import { getPool, type PoolClient } from "@/db";
import type { Order, OrderStatus, RiwaData } from "@/lib/types";
import { ensureTable, packPayload, unpackPayload } from "./store";
import { buildOrderSummary, parseOrderSummary, type OrderSummary } from "./order-summary";

const STATUSES: OrderStatus[] = ["pending", "confirmed", "processing", "shipped", "delivered", "cancelled"];
const DATE = /^\d{4}-\d{2}-\d{2}$/;

export class AdminInputError extends Error {}

function clampInt(value: number | undefined, fallback: number, min: number, max: number): number {
  const numeric = Number(value);
  if (!Number.isFinite(numeric)) return fallback;
  return Math.min(max, Math.max(min, Math.trunc(numeric)));
}

function cleanDate(value: string | null | undefined): string | null {
  if (!value) return null;
  if (!DATE.test(value)) throw new AdminInputError("Dates must use YYYY-MM-DD.");
  const parsed = new Date(`${value}T00:00:00.000Z`);
  if (Number.isNaN(parsed.getTime())) throw new AdminInputError("Invalid date.");
  return value;
}

function cleanText(value: string | null | undefined, max = 120): string {
  return (value || "").trim().slice(0, max);
}

export interface OrderQuery {
  page?: number;
  pageSize?: number;
  status?: string;
  q?: string;
  zone?: string;
  phone?: string;
  from?: string;
  to?: string;
}

interface NormalizedOrderQuery {
  page: number;
  pageSize: number;
  status: string;
  q: string;
  zone: string;
  phone: string;
  from: string | null;
  to: string | null;
}

function normalizeOrderQuery(query: OrderQuery): NormalizedOrderQuery {
  const status = cleanText(query.status, 20) || "all";
  if (status !== "all" && !STATUSES.includes(status as OrderStatus)) throw new AdminInputError("Unknown order status.");
  return {
    page: clampInt(query.page, 1, 1, 100_000),
    pageSize: clampInt(query.pageSize, 25, 10, 100),
    status,
    q: cleanText(query.q, 80),
    zone: cleanText(query.zone, 80),
    phone: cleanText(query.phone, 40),
    from: cleanDate(query.from),
    to: cleanDate(query.to),
  };
}

function rangeSql(query: { from: string | null; to: string | null }, params: unknown[]): string {
  const clauses: string[] = [];
  if (query.from) {
    params.push(query.from);
    clauses.push(`o.created_at >= $${params.length}::date`);
  }
  if (query.to) {
    params.push(query.to);
    clauses.push(`o.created_at < ($${params.length}::date + interval '1 day')`);
  }
  return clauses.length ? ` AND ${clauses.join(" AND ")}` : "";
}

function whereSql(query: NormalizedOrderQuery, params: unknown[]): string {
  const clauses: string[] = [];
  if (query.status !== "all") {
    params.push(query.status);
    clauses.push(`o.summary->>'status' = $${params.length}`);
  }
  if (query.zone && query.zone !== "all") {
    params.push(query.zone);
    clauses.push(`o.summary->>'zoneId' = $${params.length}`);
  }
  if (query.phone) {
    params.push(query.phone);
    clauses.push(`o.customer_phone = $${params.length}`);
  }
  if (query.q) {
    params.push(`%${query.q}%`);
    const index = params.length;
    clauses.push(`(o.order_number ILIKE $${index} OR o.customer_phone ILIKE $${index} OR o.summary->>'name' ILIKE $${index} OR o.summary->>'email' ILIKE $${index})`);
  }
  if (query.from) {
    params.push(query.from);
    clauses.push(`o.created_at >= $${params.length}::date`);
  }
  if (query.to) {
    params.push(query.to);
    clauses.push(`o.created_at < ($${params.length}::date + interval '1 day')`);
  }
  return clauses.length ? `WHERE ${clauses.join(" AND ")}` : "";
}

export interface AdminOrderRow {
  id: string;
  orderNumber: string;
  createdAt: string;
  status: OrderStatus;
  total: number;
  name: string;
  phone: string;
  email: string;
  zoneId: string;
  zoneLabel: string;
  note: string;
  repeat: { position: number; total: number };
}

export interface AdminOrderPage {
  rows: AdminOrderRow[];
  total: number;
  page: number;
  pageSize: number;
  pages: number;
}

function summaryOf(value: unknown): Partial<OrderSummary> {
  return value && typeof value === "object" ? (value as Partial<OrderSummary>) : {};
}

export async function readAdminOrders(query: OrderQuery = {}): Promise<AdminOrderPage> {
  await ensureTable();
  const normalized = normalizeOrderQuery(query);
  const params: unknown[] = [];
  const where = whereSql(normalized, params);
  const pool = getPool();
  const count = await pool.query<{ count: string }>(`SELECT count(*)::text AS count FROM riwa_orders o ${where}`, params);
  const total = Number(count.rows[0]?.count ?? 0);
  const page = normalized.page;
  const pageSize = normalized.pageSize;
  const listParams: unknown[] = [...params, pageSize, (page - 1) * pageSize];
  const rows = await pool.query<{
    id: string;
    order_number: string;
    created_at: Date;
    summary: unknown;
    repeat_total: number;
    repeat_position: number;
  }>(
    `SELECT o.id, o.order_number, o.created_at, o.summary,
       (SELECT count(*)::int FROM riwa_orders o2 WHERE o2.customer_phone = o.customer_phone) AS repeat_total,
       (SELECT count(*)::int FROM riwa_orders o2 WHERE o2.customer_phone = o.customer_phone
          AND (o2.created_at < o.created_at OR (o2.created_at = o.created_at AND o2.id <= o.id))) AS repeat_position
     FROM riwa_orders o ${where}
     ORDER BY o.created_at DESC, o.id DESC
     LIMIT $${listParams.length - 1} OFFSET $${listParams.length}`,
    listParams,
  );
  return {
    rows: rows.rows.map((row) => {
      const summary = summaryOf(row.summary);
      return {
        id: row.id,
        orderNumber: row.order_number,
        createdAt: new Date(row.created_at).toISOString(),
        status: (summary.status as OrderStatus) || "pending",
        total: Number(summary.total ?? 0),
        name: String(summary.name ?? ""),
        phone: String(summary.phone ?? ""),
        email: String(summary.email ?? ""),
        zoneId: String(summary.zoneId ?? ""),
        zoneLabel: String(summary.zoneLabel ?? ""),
        note: String(summary.note ?? ""),
        repeat: { position: Number(row.repeat_position || 0), total: Number(row.repeat_total || 0) },
      };
    }),
    total,
    page,
    pageSize,
    pages: Math.max(1, Math.ceil(total / pageSize)),
  };
}

export interface AdminOrderDetail {
  order: Order;
  customerOrders: number;
  customerSpend: number;
}

export async function readAdminOrder(id: string): Promise<AdminOrderDetail | null> {
  await ensureTable();
  const pool = getPool();
  const row = await pool.query<{ payload: string }>("SELECT payload FROM riwa_orders WHERE id = $1", [id]);
  if (!row.rows[0]) return null;
  const order = unpackPayload<Order>(row.rows[0].payload);
  const stats = await pool.query<{ orders: string; spend: string }>(
    `SELECT count(*)::text AS orders,
       COALESCE(sum((summary->>'total')::bigint) FILTER (WHERE summary->>'status' <> 'cancelled'), 0)::text AS spend
     FROM riwa_orders WHERE customer_phone = $1`,
    [order.customer.phone],
  );
  return {
    order,
    customerOrders: Number(stats.rows[0]?.orders ?? 0),
    customerSpend: Number(stats.rows[0]?.spend ?? 0),
  };
}

export interface OrderPatch {
  status?: OrderStatus;
  notes?: string;
  courier?: Order["courier"];
}

export async function updateAdminOrder(id: string, patch: OrderPatch): Promise<Order | null> {
  await ensureTable();
  const client: PoolClient = await getPool().connect();
  try {
    await client.query("BEGIN");
    const row = await client.query<{ payload: string; summary: unknown }>(
      "SELECT payload, summary FROM riwa_orders WHERE id = $1 FOR UPDATE",
      [id],
    );
    if (!row.rows[0]) {
      await client.query("ROLLBACK");
      return null;
    }
    const order = unpackPayload<Order>(row.rows[0].payload);
    if (patch.status !== undefined) {
      if (!STATUSES.includes(patch.status)) throw new AdminInputError("Unknown order status.");
      order.status = patch.status;
    }
    if (patch.notes !== undefined) order.notes = patch.notes.slice(0, 1000);
    if (patch.courier !== undefined) order.courier = patch.courier;

    const existing = parseOrderSummary(row.rows[0].summary);
    let summary: OrderSummary;
    if (existing) {
      summary = { ...existing, status: order.status, note: (order.notes || "").slice(0, 180) };
    } else {
      const stateRow = await client.query<{ payload: string }>("SELECT payload FROM riwa_store_state WHERE id = 'main'");
      const base = stateRow.rows[0] ? unpackPayload<RiwaData>(stateRow.rows[0].payload) : null;
      summary = buildOrderSummary(order, base?.products ?? [], base?.categories ?? []);
    }
    await client.query("UPDATE riwa_orders SET payload = $1, summary = $2::jsonb WHERE id = $3", [
      packPayload(order),
      JSON.stringify(summary),
      id,
    ]);
    await client.query("COMMIT");
    return order;
  } catch (error) {
    await client.query("ROLLBACK").catch(() => undefined);
    throw error;
  } finally {
    client.release();
  }
}

/* ---------------------------------- Analytics ---------------------------------- */

export type SeriesPeriod = "day" | "week" | "month";

function bucketStart(date: Date, period: SeriesPeriod): Date {
  const value = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
  if (period === "week") value.setUTCDate(value.getUTCDate() - ((value.getUTCDay() + 6) % 7));
  if (period === "month") value.setUTCDate(1);
  return value;
}

function bucketLabel(date: Date, period: SeriesPeriod): string {
  return date.toISOString().slice(period === "month" ? 0 : 5, period === "month" ? 7 : 10);
}

async function salesSeries(period: SeriesPeriod, buckets: number, where: string, params: unknown[]) {
  const starts: Date[] = [];
  let current = bucketStart(new Date(), period);
  for (let index = 0; index < buckets; index += 1) {
    starts.unshift(new Date(current));
    const previous = new Date(current);
    if (period === "day") previous.setUTCDate(previous.getUTCDate() - 1);
    else if (period === "week") previous.setUTCDate(previous.getUTCDate() - 7);
    else previous.setUTCMonth(previous.getUTCMonth() - 1);
    current = previous;
  }
  const local = [...params];
  local.push(period);
  const periodIndex = local.length;
  local.push(starts[0].toISOString());
  const fromIndex = local.length;
  const baseWhere = where ? `${where} AND` : "WHERE";
  const rows = await getPool().query<{ bucket: Date; orders: string; revenue: string }>(
    `SELECT date_trunc($${periodIndex}, o.created_at) AS bucket,
       count(*)::text AS orders,
       COALESCE(sum((o.summary->>'total')::bigint), 0)::text AS revenue
     FROM riwa_orders o
     ${baseWhere} o.summary->>'status' <> 'cancelled' AND o.created_at >= $${fromIndex}::timestamptz
     GROUP BY 1 ORDER BY 1`,
    local,
  );
  const found = new Map(rows.rows.map((row) => [new Date(row.bucket).getTime(), row]));
  return starts.map((start) => {
    const row = found.get(start.getTime());
    return {
      label: bucketLabel(start, period),
      revenue: Number(row?.revenue ?? 0),
      orders: Number(row?.orders ?? 0),
    };
  });
}

export interface AnalyticsSeriesPoint {
  label: string;
  revenue: number;
  orders: number;
}

export interface AnalyticsResult {
  totals: {
    revenue: number;
    orders: number;
    liveOrders: number;
    aov: number;
    customers: number;
    byStatus: Record<OrderStatus, number>;
  };
  series: { day: AnalyticsSeriesPoint[]; week: AnalyticsSeriesPoint[]; month: AnalyticsSeriesPoint[] };
  top: { productId: string; title: string; qty: number; revenue: number }[];
  categories: { name: string; revenue: number; units: number }[];
  growth: { label: string; total: number; added: number }[];
}

export async function readAdminAnalytics(options: {
  from?: string | null;
  to?: string | null;
  top?: number;
} = {}): Promise<AnalyticsResult> {
  await ensureTable();
  const from = cleanDate(options.from);
  const to = cleanDate(options.to);
  const topLimit = clampInt(options.top, 5, 1, 1000);
  const params: unknown[] = [];
  const range = rangeSql({ from, to } as NormalizedOrderQuery, params);
  const where = range ? `WHERE 1 = 1${range}` : "";
  const pool = getPool();

  const [totals, statusRows, customerRows, topRows, growthRows, catalogue, itemRows] = await Promise.all([
    pool.query<{ orders: string; live: string; revenue: string }>(
      `SELECT count(*)::text AS orders,
         count(*) FILTER (WHERE o.summary->>'status' <> 'cancelled')::text AS live,
         COALESCE(sum((o.summary->>'total')::numeric) FILTER (WHERE o.summary->>'status' <> 'cancelled'), 0)::text AS revenue
       FROM riwa_orders o ${where}`,
      params,
    ),
    pool.query<{ status: string; count: string }>(
      `SELECT COALESCE(o.summary->>'status', 'pending') AS status, count(*)::text AS count
       FROM riwa_orders o ${where} GROUP BY 1`,
      params,
    ),
    pool.query<{ count: string }>(
      `SELECT count(DISTINCT o.customer_phone)::text AS count FROM riwa_orders o ${where}`,
      params,
    ),
    pool.query<{ product_id: string; qty: string; revenue: string }>(
      `SELECT item->>'productId' AS product_id,
         COALESCE(sum((item->>'qty')::int), 0)::text AS qty,
         COALESCE(sum((item->>'qty')::int * (item->>'unitPrice')::numeric), 0)::text AS revenue
       FROM riwa_orders o
       CROSS JOIN LATERAL jsonb_array_elements(o.summary->'items') AS item
       ${where ? `${where} AND` : "WHERE"} o.summary->>'status' <> 'cancelled'
       GROUP BY 1 ORDER BY 2 DESC LIMIT $${params.length + 1}`,
      [...params, topLimit],
    ),
    pool.query<{ month: Date; added: string }>(
      `WITH firsts AS (
         SELECT customer_phone, min(created_at) AS first_at FROM riwa_orders GROUP BY customer_phone
       )
       SELECT date_trunc('month', first_at) AS month, count(*)::text AS added
       FROM firsts GROUP BY 1 ORDER BY 1`,
    ),
    readCatalogueForAnalytics(),
    pool.query<{ category_id: string; qty: string; revenue: string }>(
      `SELECT item->>'categoryId' AS category_id,
         COALESCE(sum((item->>'qty')::int), 0)::text AS qty,
         COALESCE(sum((item->>'qty')::int * (item->>'unitPrice')::numeric), 0)::text AS revenue
       FROM riwa_orders o
       CROSS JOIN LATERAL jsonb_array_elements(o.summary->'items') AS item
       ${where ? `${where} AND` : "WHERE"} o.summary->>'status' <> 'cancelled'
       GROUP BY 1 ORDER BY 3 DESC`,
      params,
    ),
  ]);

  const live = Number(totals.rows[0]?.live ?? 0);
  const revenue = Math.round(Number(totals.rows[0]?.revenue ?? 0));
  const byStatus = Object.fromEntries(STATUSES.map((status) => [status, 0])) as Record<OrderStatus, number>;
  for (const row of statusRows.rows) {
    if (STATUSES.includes(row.status as OrderStatus)) byStatus[row.status as OrderStatus] = Number(row.count);
  }

  const titles = new Map(catalogue.products.map((product) => [product.id, product.title]));
  const categoryNames = new Map(catalogue.categories.map((category) => [category.id, category.name]));

  const growth = growthFromRows(growthRows.rows);
  const [day, week, month] = await Promise.all([
    salesSeries("day", 30, where, params),
    salesSeries("week", 12, where, params),
    salesSeries("month", 6, where, params),
  ]);

  return {
    totals: {
      revenue,
      orders: Number(totals.rows[0]?.orders ?? 0),
      liveOrders: live,
      aov: live ? Math.round(revenue / live) : 0,
      customers: Number(customerRows.rows[0]?.count ?? 0),
      byStatus,
    },
    series: { day, week, month },
    top: topRows.rows.map((row) => ({
      productId: row.product_id,
      title: titles.get(row.product_id) || row.product_id,
      qty: Number(row.qty),
      revenue: Number(row.revenue),
    })),
    categories: itemRows.rows.map((row) => ({
      name: categoryNames.get(row.category_id) || (row.category_id === "other" ? "Other" : row.category_id),
      revenue: Number(row.revenue),
      units: Number(row.qty),
    })),
    growth,
  };
}

async function readCatalogueForAnalytics(): Promise<RiwaData> {
  const row = await getPool().query<{ payload: string }>("SELECT payload FROM riwa_store_state WHERE id = 'main'");
  if (!row.rows[0]) return { products: [], categories: [] } as unknown as RiwaData;
  return unpackPayload<RiwaData>(row.rows[0].payload);
}

function growthFromRows(rows: { month: Date; added: string }[]) {
  const now = new Date();
  const starts: Date[] = [];
  for (let index = 5; index >= 0; index -= 1) {
    starts.push(new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - index, 1)));
  }
  const found = new Map(rows.map((row) => [new Date(row.month).getTime(), Number(row.added)]));
  const before = rows
    .filter((row) => new Date(row.month).getTime() < starts[0].getTime())
    .reduce((sum, row) => sum + Number(row.added), 0);
  let total = before;
  return starts.map((start) => {
    const added = found.get(start.getTime()) ?? 0;
    total += added;
    return { label: start.toISOString().slice(0, 7), total, added };
  });
}

/* ---------------------------------- Customers ---------------------------------- */

export interface AdminCustomerRow {
  id: string;
  name: string;
  phone: string;
  email: string;
  createdAt: string;
  orders: number;
  spend: number;
}

export async function readAdminCustomers(query: { page?: number; pageSize?: number; q?: string } = {}): Promise<{
  rows: AdminCustomerRow[];
  total: number;
  page: number;
  pageSize: number;
  pages: number;
}> {
  await ensureTable();
  const page = clampInt(query.page, 1, 1, 100_000);
  const pageSize = clampInt(query.pageSize, 25, 10, 100);
  const q = cleanText(query.q, 80);
  const pattern = q ? `%${q}%` : null;
  const pool = getPool();
  const count = await pool.query<{ count: string }>(
    `SELECT count(*)::text AS count FROM (
       SELECT 1 FROM riwa_orders o
       WHERE ($1::text IS NULL OR o.customer_phone ILIKE $1 OR o.summary->>'name' ILIKE $1 OR o.summary->>'email' ILIKE $1)
       GROUP BY o.customer_phone
     ) grouped`,
    [pattern],
  );
  const total = Number(count.rows[0]?.count ?? 0);
  const rows = await pool.query<{
    phone: string;
    name: string | null;
    email: string | null;
    created_at: Date;
    orders: number;
    spend: string;
  }>(
    `WITH matched AS (
       SELECT o.customer_phone FROM riwa_orders o
       WHERE ($1::text IS NULL OR o.customer_phone ILIKE $1 OR o.summary->>'name' ILIKE $1 OR o.summary->>'email' ILIKE $1)
       GROUP BY o.customer_phone
     ), grouped AS (
       SELECT o.customer_phone AS phone,
         (array_agg(o.summary->>'name' ORDER BY o.created_at DESC))[1] AS name,
         (array_agg(o.summary->>'email' ORDER BY o.created_at DESC))[1] AS email,
         min(o.created_at) AS created_at,
         count(*)::int AS orders,
         COALESCE(sum((o.summary->>'total')::bigint) FILTER (WHERE o.summary->>'status' <> 'cancelled'), 0)::text AS spend,
         (array_agg(o.id ORDER BY o.created_at DESC))[1] AS last_order_id
       FROM riwa_orders o
       WHERE o.customer_phone IN (SELECT customer_phone FROM matched)
       GROUP BY o.customer_phone
     )
     SELECT phone, name, email, created_at, orders, spend FROM grouped
     ORDER BY created_at DESC LIMIT $2 OFFSET $3`,
    [pattern, pageSize, (page - 1) * pageSize],
  );
  return {
    rows: rows.rows.map((row) => ({
      id: `cu-${row.phone}`,
      name: row.name || "",
      phone: row.phone,
      email: row.email || "",
      createdAt: new Date(row.created_at).toISOString(),
      orders: Number(row.orders),
      spend: Number(row.spend),
    })),
    total,
    page,
    pageSize,
    pages: Math.max(1, Math.ceil(total / pageSize)),
  };
}

/* ------------------------------------ Export ----------------------------------- */

export async function adminOrdersCsv(query: OrderQuery = {}): Promise<string> {
  await ensureTable();
  const normalized = normalizeOrderQuery(query);
  const params: unknown[] = [];
  const where = whereSql(normalized, params);
  const rows = await getPool().query<{ order_number: string; created_at: Date; summary: unknown }>(
    `SELECT o.order_number, o.created_at, o.summary FROM riwa_orders o ${where}
     ORDER BY o.created_at DESC LIMIT 20000`,
    params,
  );
  const catalogue = await readCatalogueForAnalytics();
  const titles = new Map(catalogue.products.map((product) => [product.id, product.title]));
  const header = ["Order", "Date", "Status", "Customer", "Phone", "Zone", "Items", "Subtotal", "Discount", "Shipping", "Total", "Note"];
  const lines = [header.join(",")];
  for (const row of rows.rows) {
    const summary = summaryOf(row.summary);
    const items = (summary.items || [])
      .map((item) => `${titles.get(item.productId) || item.productId} × ${item.qty}`)
      .join(" | ");
    const values = [
      row.order_number,
      new Date(row.created_at).toISOString().slice(0, 10),
      String(summary.status || "pending"),
      String(summary.name || ""),
      String(summary.phone || ""),
      String(summary.zoneLabel || ""),
      items,
      String(summary.subtotal ?? 0),
      String(summary.discount ?? 0),
      String(summary.shipping ?? 0),
      String(summary.total ?? 0),
      String(summary.note || ""),
    ];
    lines.push(values.map((value) => {
      const text = String(value);
      return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
    }).join(","));
  }
  return lines.join("\n");
}
