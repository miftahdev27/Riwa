import dotenv from "dotenv";
import pg from "pg";

dotenv.config({ path: ".env.local", quiet: true });
dotenv.config({ quiet: true });

// Next dev derives request.url from the host header, so the smoke client uses the same host it sends.
const BASE = process.env.SMOKE_BASE || "http://localhost:3000";
const ORIGIN = BASE;
const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL, ssl: { rejectUnauthorized: false } });
const results = [];
const check = (name, ok, detail = "") => { results.push({ name, ok, detail }); console.log(`${ok ? "PASS" : "FAIL"} ${name}${detail ? " :: " + detail : ""}`); };

// 1. tables
const tables = await pool.query("select tablename from pg_tables where schemaname='public' order by tablename");
check("tables exist", ["riwa_store_state", "riwa_orders", "riwa_seed_migrations"].every((t) => tables.rows.some((r) => r.tablename === t)), tables.rows.map((r) => r.tablename).join(","));

// 2. store data served from DB
const storeRes = await fetch(`${BASE}/api/store`, { cache: "no-store" });
const store = await storeRes.json();
const data = store.data ?? store;
check("GET /api/store", storeRes.status === 200, `status ${storeRes.status}`);
check("catalogue seeded", Array.isArray(data.products) && data.products.length > 0, `${data.products?.length ?? 0} products`);
check("categories seeded", (data.categories?.length ?? 0) > 0, `${data.categories?.length ?? 0} categories`);

const stateRow = await pool.query("select version, payload from riwa_store_state where id='main'");
check("state row persisted", stateRow.rowCount === 1, `version ${stateRow.rows[0]?.version}`);
const ordersBefore = await pool.query("select count(*)::int as n from riwa_orders");

// snapshot state so the smoke order leaves no trace
const snapshot = stateRow.rows[0]?.payload;

// 3. place an order
const pick = data.products
  .map((p) => ({ product: p, variant: (p.variants ?? []).find((v) => v.active !== false && v.stock > 0) }))
  .find((x) => x.variant);
const product = pick?.product;
const variant = pick?.variant;
const zone = data.shipping?.zones?.[0];
if (!product || !zone) {
  check("order prerequisites", false, "no in-stock product or shipping zone");
} else {
  const orderRes = await fetch(`${BASE}/api/orders`, {
    method: "POST",
    headers: { "content-type": "application/json", origin: ORIGIN },
    body: JSON.stringify({
      cart: [{ productId: product.id, variantId: variant.id, qty: 1 }],
      input: { name: "Smoke Test", phone: "01712345678", email: "", address: "House 1, Road 2, Dhanmondi, Dhaka", zoneId: zone.id, couponCode: "", notes: "Smoke note: leave with the guard." },
    }),
  });
  const orderBody = await orderRes.json();
  check("POST /api/orders", orderRes.status === 201, `status ${orderRes.status} ${orderRes.status !== 201 ? JSON.stringify(orderBody).slice(0, 200) : orderBody.order?.orderNumber}`);
  if (orderRes.status === 201) {
    const created = await pool.query("select order_number, customer_phone from riwa_orders where order_number=$1", [orderBody.order.orderNumber]);
    check("order row written", created.rowCount === 1, created.rows[0]?.order_number);
    const cookie = orderRes.headers.get("set-cookie")?.split(";")[0] ?? "";
    const track = await fetch(`${BASE}/api/orders/${orderBody.order.orderNumber}`, { headers: { cookie } });
    const tracked = await track.json().catch(() => ({}));
    check("order lookup with access cookie", track.status === 200, `status ${track.status}`);
    check("order note round-trips", tracked.order?.notes === "Smoke note: leave with the guard.", JSON.stringify(tracked.order?.notes ?? null));
    const foreign = await fetch(`${BASE}/api/orders/${orderBody.order.orderNumber}`);
    check("order lookup blocked without cookie", foreign.status === 401 || foreign.status === 403 || foreign.status === 404, `status ${foreign.status}`);
    await pool.query("delete from riwa_orders where order_number=$1", [orderBody.order.orderNumber]);
  }
  const badOrigin = await fetch(`${BASE}/api/orders`, { method: "POST", headers: { "content-type": "application/json", origin: "https://evil.example" }, body: JSON.stringify({ cart: [], input: {} }) });
  check("cross-origin order rejected", badOrigin.status === 403, `status ${badOrigin.status}`);
  if (snapshot) await pool.query("update riwa_store_state set payload=$1 where id='main'", [snapshot]);
}

// 4. admin login + admin data
const login = await fetch(`${BASE}/api/admin/auth`, {
  method: "POST",
  headers: { "content-type": "application/json", origin: ORIGIN },
  body: JSON.stringify({ email: process.env.RIWA_ADMIN_EMAIL, password: process.env.RIWA_ADMIN_PASSWORD }),
});
const loginCookie = login.headers.get("set-cookie")?.split(";")[0] ?? "";
check("POST /api/admin/auth", login.status === 200 && loginCookie.length > 0, `status ${login.status}`);
const wrong = await fetch(`${BASE}/api/admin/auth`, { method: "POST", headers: { "content-type": "application/json", origin: ORIGIN }, body: JSON.stringify({ email: process.env.RIWA_ADMIN_EMAIL, password: "wrong-password-123" }) });
check("wrong password rejected", wrong.status === 401 || wrong.status === 400, `status ${wrong.status}`);
const adminStore = await fetch(`${BASE}/api/admin/store`, { headers: { cookie: loginCookie } });
check("GET /api/admin/store with session", adminStore.status === 200, `status ${adminStore.status}`);
const anonAdmin = await fetch(`${BASE}/api/admin/store`);
check("admin store requires session", anonAdmin.status === 401, `status ${anonAdmin.status}`);

// 5. pages
for (const path of ["/", "/shop", "/cart", "/search?q=hood", "/admin/settings"]) {
  const r = await fetch(`${BASE}${path}`, { redirect: "manual" });
  check(`page ${path}`, r.status === 200 || r.status === 307 || r.status === 308, `status ${r.status}`);
}

const ordersAfter = await pool.query("select count(*)::int as n from riwa_orders");
check("no leftover test order", ordersAfter.rows[0].n === ordersBefore.rows[0].n, `${ordersBefore.rows[0].n} -> ${ordersAfter.rows[0].n}`);

console.log(`\n${results.filter((r) => r.ok).length}/${results.length} checks passed`);
await pool.end();
process.exit(results.every((r) => r.ok) ? 0 : 1);
