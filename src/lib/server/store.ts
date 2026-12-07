import type { RiwaData, Order, Customer, CartLine } from "@/lib/types";
import { getPool, type PoolClient } from "@/db";
import { seedData } from "@/data/seed";
import { seedSalesData } from "@/data/seed-sales.server";
import { randomUUID } from "node:crypto";
import { gzipSync, gunzipSync } from "node:zlib";
import { buildOrderSummary } from "./order-summary";

const STATE_TABLE_SQL = `CREATE TABLE IF NOT EXISTS riwa_store_state (
  id TEXT PRIMARY KEY CHECK (id = 'main'),
  payload TEXT NOT NULL,
  version BIGINT NOT NULL DEFAULT 1,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
)`;
const ORDERS_TABLE_SQL = `CREATE TABLE IF NOT EXISTS riwa_orders (
  id TEXT PRIMARY KEY,
  order_number TEXT NOT NULL UNIQUE,
  created_at TIMESTAMPTZ NOT NULL,
  customer_phone TEXT NOT NULL,
  payload TEXT NOT NULL
)`;

// Payloads are stored gzipped behind a short marker. The state snapshot is ~157 KB of JSON and an
// order is ~1 KB; compressing them cuts database egress (the Supabase free-tier metric) by about 5x
// without changing the domain model. Rows written before this change are plain JSON and stay readable.
const PACK_PREFIX = "gz:";

export function packPayload(value: unknown): string {
  return PACK_PREFIX + gzipSync(Buffer.from(JSON.stringify(value), "utf8"), { level: 6 }).toString("base64");
}

export function unpackPayload<T>(payload: string): T {
  if (payload.startsWith(PACK_PREFIX)) {
    return JSON.parse(gunzipSync(Buffer.from(payload.slice(PACK_PREFIX.length), "base64")).toString("utf8")) as T;
  }
  return JSON.parse(payload) as T;
}

let tableReady: Promise<void> | null = null;

/** Cheap probe: when the schema already exists, a cold start skips the DDL and migration statements below. */
async function schemaExists(pool: ReturnType<typeof getPool>): Promise<boolean> {
  try {
    await pool.query("SELECT 1 FROM riwa_store_state WHERE id = 'main'");
    await pool.query("SELECT 1 FROM riwa_orders LIMIT 1");
    await pool.query("SELECT 1 FROM riwa_seed_migrations LIMIT 1");
    return true;
  } catch { return false; }
}

export async function ensureTable() {
  if (!tableReady) {
    tableReady = (async () => {
      const pool = getPool();
      // Setup used to run on every cold start, which cost ~1.8 s before the first admin request.
      if (await schemaExists(pool)) return;
      await pool.query(STATE_TABLE_SQL);
      await pool.query(ORDERS_TABLE_SQL);
      // Queryable order summary. Additive only: the gzipped payload stays the source of truth.
      await pool.query("ALTER TABLE riwa_orders ADD COLUMN IF NOT EXISTS summary JSONB NOT NULL DEFAULT '{}'::jsonb");
      await pool.query("CREATE INDEX IF NOT EXISTS riwa_orders_created_at_idx ON riwa_orders (created_at DESC)");
      await pool.query("CREATE INDEX IF NOT EXISTS riwa_orders_summary_status_idx ON riwa_orders ((summary->>'status'))");
      await pool.query("CREATE INDEX IF NOT EXISTS riwa_orders_customer_phone_idx ON riwa_orders (customer_phone)");
      await pool.query("CREATE INDEX IF NOT EXISTS riwa_orders_summary_zone_idx ON riwa_orders ((summary->>'zoneId'))");
      await pool.query("CREATE TABLE IF NOT EXISTS riwa_seed_migrations (id TEXT PRIMARY KEY, applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW())");

      const client: PoolClient = await pool.connect();
      try {
        await client.query("BEGIN");
        // The advisory transaction lock makes first boot safe when multiple app instances start together.
        await client.query("SELECT pg_advisory_xact_lock(73194261)");
        const marker = await client.query("SELECT id FROM riwa_seed_migrations WHERE id = 'starter-content-v2'");
        const starter = seedData();
        const starterOrders = seedSalesData(starter).orders;
        const selected = await client.query<{ payload: string }>("SELECT payload FROM riwa_store_state WHERE id = 'main' FOR UPDATE");

        if (!selected.rows[0]) {
          await client.query(
            "INSERT INTO riwa_store_state (id, payload, version) VALUES ('main', $1, 1)",
            [packPayload({ ...starter, orders: [], customers: [] })],
          );
          await persistOrders(client, starterOrders, starter.products, starter.categories);
        } else if (!marker.rows.length) {
          // Upgrade a database initialized by the earlier incomplete package without overwriting owner edits.
          const current = parsePayload(selected.rows[0].payload);
          let changed = false;
          const previouslyEmptyBuild = current.products.length === 0 && current.coupons.length === 0;
          if (!current.products.length) { current.products = starter.products; changed = true; }
          if (!current.categories.length) { current.categories = starter.categories; changed = true; }
          else {
            const currentIds = new Set(current.categories.map((item) => item.id));
            const missing = starter.categories.filter((item) => !currentIds.has(item.id));
            if (missing.length) { current.categories = [...current.categories, ...missing]; changed = true; }
            const starterById = new Map(starter.categories.map((item) => [item.id, item]));
            current.categories = current.categories.map((item) => {
              const defaults = starterById.get(item.id);
              if (defaults && !item.image && defaults.image) { changed = true; return { ...item, image: defaults.image }; }
              return item;
            });
          }
          if (!current.attributes.length) { current.attributes = starter.attributes; changed = true; }
          if (!current.coupons.length) { current.coupons = starter.coupons; changed = true; }
          if (!current.homepage.length || previouslyEmptyBuild) { current.homepage = starter.homepage; changed = true; }
          else {
            const ids = new Set(current.homepage.map((item) => item.id));
            const missing = starter.homepage.filter((item) => !ids.has(item.id));
            if (missing.length) { current.homepage = [...current.homepage, ...missing]; changed = true; }
          }
          if (!current.pages.length) { current.pages = starter.pages; changed = true; }
          if (!current.navigation.header.length && !current.navigation.footer.length) { current.navigation = starter.navigation; changed = true; }
          if (!current.settings.marketing) { current.settings.marketing = starter.settings.marketing; changed = true; }
          if (changed) {
            await client.query("UPDATE riwa_store_state SET payload = $1, version = version + 1, updated_at = NOW() WHERE id = 'main'", [packPayload({ ...current, orders: [], customers: [] })]);
          }
          const orderCount = await client.query("SELECT COUNT(*)::int AS count FROM riwa_orders");
          if (Number(orderCount.rows[0]?.count ?? 0) === 0) await persistOrders(client, starterOrders, starter.products, starter.categories);
        }
        // One-time rewrite of rows written before gzip packing was introduced. This lowers database
        // egress for every future read without changing the stored data; the marker makes it run once.
        const compressionMarker = await client.query("SELECT id FROM riwa_seed_migrations WHERE id = 'payload-compression-v1'");
        if (!compressionMarker.rows.length) {
          const stateRow = await client.query<{ payload: string }>("SELECT payload FROM riwa_store_state WHERE id = 'main' FOR UPDATE");
          if (stateRow.rows[0] && !stateRow.rows[0].payload.startsWith(PACK_PREFIX)) {
            await client.query(
              "UPDATE riwa_store_state SET payload = $1 WHERE id = 'main'",
              [packPayload(parsePayload(stateRow.rows[0].payload))],
            );
          }
          const plainOrders = await client.query<{ id: string; payload: string }>("SELECT id, payload FROM riwa_orders WHERE payload NOT LIKE 'gz:%'");
          for (const row of plainOrders.rows) {
            await client.query(
              "UPDATE riwa_orders SET payload = $1 WHERE id = $2",
              [packPayload(unpackPayload<Order>(row.payload)), row.id],
            );
          }
          await client.query("INSERT INTO riwa_seed_migrations (id) VALUES ('payload-compression-v1') ON CONFLICT (id) DO NOTHING");
        }

        // One-time backfill of the queryable order summary. Batched UNNEST updates keep this to a
        // handful of round trips even when the shop already has thousands of orders.
        const summaryMarker = await client.query("SELECT id FROM riwa_seed_migrations WHERE id = 'order-summary-v1'");
        if (!summaryMarker.rows.length) {
          const stateRow = await client.query<{ payload: string }>("SELECT payload FROM riwa_store_state WHERE id = 'main'");
          const base = stateRow.rows[0] ? parsePayload(stateRow.rows[0].payload) : starter;
          const pending = await client.query<{ id: string; payload: string }>(
            "SELECT id, payload FROM riwa_orders WHERE summary IS NULL OR summary = '{}'::jsonb ORDER BY created_at",
          );
          for (let index = 0; index < pending.rows.length; index += 250) {
            const batch = pending.rows.slice(index, index + 250);
            const ids = batch.map((row) => row.id);
            const summaries = batch.map((row) => JSON.stringify(buildOrderSummary(unpackPayload<Order>(row.payload), base.products, base.categories)));
            await client.query(
              "UPDATE riwa_orders AS o SET summary = v.summary::jsonb FROM unnest($1::text[], $2::text[]) AS v(id, summary) WHERE o.id = v.id",
              [ids, summaries],
            );
          }
          await client.query("INSERT INTO riwa_seed_migrations (id) VALUES ('order-summary-v1') ON CONFLICT (id) DO NOTHING");
        }

        await client.query("INSERT INTO riwa_seed_migrations (id) VALUES ('starter-content-v2') ON CONFLICT (id) DO NOTHING");
        await client.query("COMMIT");
      } catch (error) {
        await client.query("ROLLBACK").catch(() => undefined);
        throw error;
      } finally {
        client.release();
      }
    })().catch((error) => { tableReady = null; throw error; });
  }
  await tableReady;
}

function parsePayload(payload: string): RiwaData {
  const value = unpackPayload<RiwaData>(payload);
  if (!value || !Array.isArray(value.products) || !Array.isArray(value.categories) || !value.settings) {
    throw new Error("RIWA database state is invalid. Restore a valid backup before continuing.");
  }
  value.orders = Array.isArray(value.orders) ? value.orders : [];
  value.customers = Array.isArray(value.customers) ? value.customers : [];
  value.settings.marketing = value.settings.marketing ?? { metaPixelEnabled: false, metaPixelId: "" };
  // Branding columns added after the first release: default them so older database rows stay valid.
  value.settings.logoImage = typeof value.settings.logoImage === "string" ? value.settings.logoImage : "";
  value.settings.logoTextMode = value.settings.logoTextMode === "image" ? "image" : "text";
  value.settings.logoTextImage = typeof value.settings.logoTextImage === "string" ? value.settings.logoTextImage : "";
  return value;
}

async function readOrders(queryable: Pick<PoolClient, "query">, limit?: number): Promise<Order[]> {
  const result = limit
    ? await queryable.query<{ payload: string }>("SELECT payload FROM riwa_orders ORDER BY created_at DESC LIMIT $1", [limit])
    : await queryable.query<{ payload: string }>("SELECT payload FROM riwa_orders ORDER BY created_at DESC");
  return result.rows.map((row) => unpackPayload<Order>(row.payload));
}

/** One order by its public number, without reading the catalogue or the rest of the order history. */
export async function readOrderByNumber(orderNumber: string): Promise<Order | null> {
  await ensureTable();
  const result = await getPool().query<{ payload: string }>("SELECT payload FROM riwa_orders WHERE order_number = $1", [orderNumber]);
  return result.rows[0] ? unpackPayload<Order>(result.rows[0].payload) : null;
}

function customersFromOrders(orders: Order[]): Customer[] {
  const byPhone = new Map<string, Customer>();
  for (const order of [...orders].sort((a, b) => a.createdAt.localeCompare(b.createdAt))) {
    const phone = order.customer.phone;
    const existing = byPhone.get(phone);
    byPhone.set(phone, {
      id: order.customerId || existing?.id || `cu-${randomUUID()}`,
      name: order.customer.name,
      phone,
      email: order.customer.email,
      createdAt: existing?.createdAt || order.createdAt,
    });
  }
  return [...byPhone.values()].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

function withSales(base: RiwaData, orders: Order[]): RiwaData {
  return { ...base, orders, customers: customersFromOrders(orders) };
}

export async function readStoreState(): Promise<RiwaData> {
  await ensureTable();
  const pool = getPool();
  const result = await pool.query<{ payload: string }>("SELECT payload FROM riwa_store_state WHERE id = 'main'");
  if (!result.rows[0]) throw new Error("RIWA store state has not been initialized.");
  const base = parsePayload(result.rows[0].payload);
  const orders = await readOrders(pool);
  return withSales(base, orders);
}

// The public catalogue is read on every storefront visit, so it is cached in-process and
// revalidated with a tiny version query instead of transferring the whole state each time.
// Hosting CDNs can additionally cache the JSON response (see /api/store).
let publicCache: { version: string; data: RiwaData } | null = null;
let publicInFlight: Promise<RiwaData> | null = null;

export async function readPublicStoreVersion(): Promise<string> {
  await ensureTable();
  const current = await getPool().query<{ version: string }>("SELECT version::text AS version FROM riwa_store_state WHERE id = 'main'");
  const version = current.rows[0]?.version;
  if (!version) throw new Error("RIWA store state has not been initialized.");
  return version;
}

export async function readPublicStoreStateWithVersion(): Promise<{ data: RiwaData; version: string }> {
  const version = await readPublicStoreVersion();
  if (publicCache?.version === version) return { data: publicCache.data, version };
  // Coalesce concurrent misses so a cold or freshly changed store is read from the database once.
  if (!publicInFlight) {
    publicInFlight = (async () => {
      const pool = getPool();
      const result = await pool.query<{ payload: string }>("SELECT payload FROM riwa_store_state WHERE id = 'main'");
      if (!result.rows[0]) throw new Error("RIWA store state has not been initialized.");
      // Orders and customers are private; the storefront never needs them.
      const data = publicStoreState(parsePayload(result.rows[0].payload));
      publicCache = { version, data };
      return data;
    })().finally(() => { publicInFlight = null; });
  }
  return { data: await publicInFlight, version };
}

export async function readPublicStoreState(): Promise<RiwaData> {
  return (await readPublicStoreStateWithVersion()).data;
}

async function persistOrders(client: PoolClient, orders: Order[], products: RiwaData["products"], categories: RiwaData["categories"]) {
  const ids: string[] = [];
  for (const order of orders) {
    ids.push(order.id);
    await client.query(
      `INSERT INTO riwa_orders (id, order_number, created_at, customer_phone, payload, summary)
       VALUES ($1, $2, $3, $4, $5, $6::jsonb)
       ON CONFLICT (id) DO UPDATE SET order_number = EXCLUDED.order_number,
         created_at = EXCLUDED.created_at, customer_phone = EXCLUDED.customer_phone, payload = EXCLUDED.payload, summary = EXCLUDED.summary`,
      [order.id, order.orderNumber, order.createdAt, order.customer.phone, packPayload(order), JSON.stringify(buildOrderSummary(order, products, categories))],
    );
  }
  if (ids.length) await client.query("DELETE FROM riwa_orders WHERE NOT (id = ANY($1::text[]))", [ids]);
  else await client.query("DELETE FROM riwa_orders");
}

/** Writes only the orders that actually changed, so a settings save never rewrites the whole order table. */
async function syncOrders(
  client: PoolClient,
  previous: Order[],
  next: Order[],
  prune: boolean,
  products: RiwaData["products"],
  categories: RiwaData["categories"],
) {
  // Compare the logical JSON, not the packed string: gzip output is not guaranteed to be identical
  // across runs, and comparing against a packed value would rewrite every order on every save.
  const before = new Map(previous.map((order) => [order.id, JSON.stringify(order)]));
  const kept = new Set<string>();
  for (const order of next) {
    kept.add(order.id);
    const serialized = JSON.stringify(order);
    if (before.get(order.id) === serialized) continue;
    const payload = packPayload(order);
    await client.query(
      `INSERT INTO riwa_orders (id, order_number, created_at, customer_phone, payload, summary)
       VALUES ($1, $2, $3, $4, $5, $6::jsonb)
       ON CONFLICT (id) DO UPDATE SET order_number = EXCLUDED.order_number,
         created_at = EXCLUDED.created_at, customer_phone = EXCLUDED.customer_phone, payload = EXCLUDED.payload, summary = EXCLUDED.summary`,
      [order.id, order.orderNumber, order.createdAt, order.customer.phone, payload, JSON.stringify(buildOrderSummary(order, products, categories))],
    );
  }
  // A windowed read never sees older rows, so it must never prune rows it did not load.
  if (!prune) return;
  const removed = [...before.keys()].filter((id) => !kept.has(id));
  if (removed.length) await client.query("DELETE FROM riwa_orders WHERE id = ANY($1::text[])", [removed]);
}

/** Marks the storefront cache stale so the next read picks up a write that did not bump the state row. */
export function invalidatePublicCache() {
  publicCache = null;
}

/**
 * Transactional write over the store snapshot.
 *
 * `ordersLimit` bounds how much order history is loaded. Checkout only needs today's order numbers and
 * the newest rows, so it passes a small window; without it the growing order table would be read in full
 * on every single order (the largest source of database egress at a few hundred orders per day).
 */
export async function mutateStoreState<T>(
  mutate: (current: RiwaData) => Promise<{ next: RiwaData; result: T }> | { next: RiwaData; result: T },
  options: { ordersLimit?: number; pruneOrders?: boolean } = {},
): Promise<T> {
  await ensureTable();
  const client: PoolClient = await getPool().connect();
  try {
    await client.query("BEGIN");
    const selected = await client.query<{ payload: string }>("SELECT payload FROM riwa_store_state WHERE id = 'main' FOR UPDATE");
    if (!selected.rows[0]) throw new Error("RIWA store state has not been initialized.");
    const base = parsePayload(selected.rows[0].payload);
    const windowed = options.ordersLimit ? Math.max(1, Math.floor(options.ordersLimit)) : undefined;
    const current = withSales(base, await readOrders(client, windowed));
    const updated = await mutate(current);
    // A handler can reject a request by returning the untouched snapshot (e.g. an invalid review).
    // Rolling back avoids a needless write and version bump that would invalidate every cached catalogue.
    if (updated.next === current) {
      await client.query("ROLLBACK");
      return updated.result;
    }
    const orders = Array.isArray(updated.next.orders) ? updated.next.orders : current.orders;
    const stateToSave = { ...updated.next, orders: [], customers: [] };
    await client.query(
      "UPDATE riwa_store_state SET payload = $1, version = version + 1, updated_at = NOW() WHERE id = 'main'",
      [packPayload(stateToSave)],
    );
    // Admin order edits send the order list the browser loaded earlier. If a shopper placed a new
    // order in the meantime, that row is not in the request; pruning would silently delete it.
    // Order history has no delete action, so admin saves are upsert-only.
    await syncOrders(client, current.orders, orders, !windowed && options.pruneOrders !== false, stateToSave.products, stateToSave.categories);
    publicCache = null;
    await client.query("COMMIT");
    return updated.result;
  } catch (error) {
    await client.query("ROLLBACK").catch(() => undefined);
    throw error;
  } finally {
    client.release();
  }
}

/**
 * Checkout write path.
 *
 * Unlike `mutateStoreState`, it never loads the order history. A new order only needs the recently
 * generated order numbers (to avoid duplicates) and then writes exactly one order row. This keeps a
 * checkout's database read flat as the shop grows, instead of transferring hundreds of full orders.
 */
export async function mutateCheckout<T>(
  mutate: (current: RiwaData) => { next: RiwaData; order?: Order | null; result: T },
): Promise<T> {
  await ensureTable();
  const client: PoolClient = await getPool().connect();
  try {
    await client.query("BEGIN");
    const selected = await client.query<{ payload: string }>("SELECT payload FROM riwa_store_state WHERE id = 'main' FOR UPDATE");
    if (!selected.rows[0]) throw new Error("RIWA store state has not been initialized.");

    const base = parsePayload(selected.rows[0].payload);
    // Order numbers are short (~22 bytes); only this column is transferred, never the order payload.
    const numbers = await client.query<{ order_number: string }>("SELECT order_number FROM riwa_orders ORDER BY created_at DESC LIMIT 200");
    const current: RiwaData = {
      ...base,
      orders: numbers.rows.map((row) => ({ orderNumber: row.order_number } as Order)),
      customers: [],
    };

    const updated = mutate(current);
    // A rejected order (bad address, sold out…) must not bump the version or rewrite the snapshot:
    // otherwise invalid submissions would force every storefront reader to re-download the catalogue.
    if (!updated.order) {
      await client.query("ROLLBACK");
      return updated.result;
    }

    const stateToSave = { ...updated.next, orders: [], customers: [] };
    const saved = await client.query<{ version: string }>(
      "UPDATE riwa_store_state SET payload = $1, version = version + 1, updated_at = NOW() WHERE id = 'main' RETURNING version::text AS version",
      [packPayload(stateToSave)],
    );

    const order = updated.order;
    await client.query(
      `INSERT INTO riwa_orders (id, order_number, created_at, customer_phone, payload, summary)
       VALUES ($1, $2, $3, $4, $5, $6::jsonb)
       ON CONFLICT (id) DO UPDATE SET order_number = EXCLUDED.order_number,
         created_at = EXCLUDED.created_at, customer_phone = EXCLUDED.customer_phone, payload = EXCLUDED.payload, summary = EXCLUDED.summary`,
      [order.id, order.orderNumber, order.createdAt, order.customer.phone, packPayload(order), JSON.stringify(buildOrderSummary(order, stateToSave.products, stateToSave.categories))],
    );

    await client.query("COMMIT");
    // Prime the in-process catalogue cache so the confirmation page and any Meta CAPI prep do not
    // re-read the state row immediately after this transaction.
    publicCache = { version: saved.rows[0].version, data: publicStoreState(stateToSave) };
    return updated.result;
  } catch (error) {
    await client.query("ROLLBACK").catch(() => undefined);
    throw error;
  } finally {
    client.release();
  }
}

/**
 * Catalogue snapshot for admin screens. Orders and customers are intentionally empty: they are read
 * through paginated endpoints so a shop with years of orders never downloads its whole history just
 * to open a product editor.
 */
export async function readAdminCatalogueState(): Promise<RiwaData> {
  await ensureTable();
  const selected = await getPool().query<{ payload: string }>("SELECT payload FROM riwa_store_state WHERE id = 'main'");
  if (!selected.rows[0]) throw new Error("RIWA store state has not been initialized.");
  const base = parsePayload(selected.rows[0].payload);
  return { ...base, orders: [], customers: [] };
}

export function publicStoreState(data: RiwaData): RiwaData {
  const visibleCategories = data.categories.filter((category) => category.visible);
  const categoryIds = new Set(visibleCategories.map((category) => category.id));
  return {
    ...data,
    categories: visibleCategories,
    products: data.products.filter((product) =>
      product.status === "active" &&
      (!product.publishAt || new Date(product.publishAt).getTime() <= Date.now()) &&
      categoryIds.has(product.categoryId),
    ),
    orders: [],
    customers: [],
    reviews: data.reviews.filter((review) => review.status === "approved"),
    pages: data.pages.filter((page) => page.status === "published"),
    media: [],
  };
}

export function applyOrderToState(data: RiwaData, order: Order): RiwaData {
  const products = data.products.map((product) => {
    const items = order.items.filter((item) => item.productId === product.id);
    if (!items.length) return product;
    const variants = product.variants.map((variant) => {
      const quantity = items.filter((line) => line.variantId === variant.id).reduce((sum, line) => sum + line.qty, 0);
      return quantity ? { ...variant, stock: Math.max(0, variant.stock - quantity) } : variant;
    });
    const plainQty = items.filter((line) => !line.variantId).reduce((sum, line) => sum + line.qty, 0);
    return { ...product, variants, stock: Math.max(0, product.stock - plainQty) };
  });
  const coupons = data.coupons.map((coupon) => coupon.code === order.couponCode ? { ...coupon, used: coupon.used + 1 } : coupon);
  const existing = data.customers.find((customer) => customer.phone === order.customer.phone);
  const customerId = existing?.id ?? `cu-${randomUUID()}`;
  const customers = existing ? data.customers : [...data.customers, {
    id: customerId, name: order.customer.name, phone: order.customer.phone,
    email: order.customer.email, createdAt: order.createdAt,
  }];
  return { ...data, products, coupons, customers, orders: [{ ...order, customerId }, ...data.orders] };
}

export function safeCart(value: unknown): CartLine[] {
  if (!Array.isArray(value) || value.length === 0 || value.length > 100) throw new Error("Your cart is empty or invalid.");
  const quantities = new Map<string, CartLine>();
  for (const item of value) {
    const line = item as Partial<CartLine> | null;
    if (!line || typeof line.productId !== "string" || !(line.variantId === null || typeof line.variantId === "string") || !Number.isInteger(line.qty) || (line.qty as number) < 1) {
      throw new Error("Your cart contains an invalid item.");
    }
    const key = `${line.productId}::${line.variantId ?? "-"}`;
    const qty = (quantities.get(key)?.qty ?? 0) + (line.qty as number);
    if (qty > 20) throw new Error("You can order up to 20 units of the same item.");
    quantities.set(key, { productId: line.productId, variantId: line.variantId ?? null, qty });
  }
  return [...quantities.values()];
}
