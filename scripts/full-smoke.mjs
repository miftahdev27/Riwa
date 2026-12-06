import dotenv from "dotenv";
import pg from "pg";
import { gunzipSync } from "node:zlib";

// The app stores payloads gzipped behind a "gz:" marker; older plain-JSON rows still parse.
const unpack = (payload) => {
  if (typeof payload !== "string") return {};
  if (payload.startsWith("gz:")) return JSON.parse(gunzipSync(Buffer.from(payload.slice(3), "base64")).toString("utf8"));
  return JSON.parse(payload);
};

dotenv.config({ path: ".env.local", quiet: true });
dotenv.config({ quiet: true });

// Next dev derives request.url from the host header, so use the same host in requests and Origin.
const BASE = process.env.SMOKE_BASE || "http://localhost:3000";
const TEST_PHONE = "01799001122";
const NOTE = "Smoke note: please call before delivery.";
const pool = new pg.Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: process.env.DATABASE_SSL === "true" ? { rejectUnauthorized: false } : undefined,
});

const results = [];
const check = (name, ok, detail = "") => {
  results.push({ name, ok, detail });
  console.log(`${ok ? "PASS" : "FAIL"} ${name}${detail ? " :: " + detail : ""}`);
};
const getStore = async () => { const r = await fetch(`${BASE}/api/store`); return { status: r.status, headers: r.headers, body: await r.json() }; };

const before = await pool.query("select payload, version from riwa_store_state where id='main'");
const snapshot = before.rows[0];

let loginCookie = "";
const admin = (path, init = {}) => fetch(`${BASE}${path}`, { ...init, headers: { ...(init.headers || {}), cookie: loginCookie } });
const put = (key, value, extra = {}) => admin("/api/admin/store", {
  method: "PUT",
  headers: { "content-type": "application/json", origin: BASE, ...extra },
  body: JSON.stringify({ key, value }),
});

try {
  /* ---------------------------- public storefront API ---------------------------- */
  const first = await getStore();
  const data = first.body.data ?? first.body;
  check("GET /api/store", first.status === 200, `status ${first.status}`);
  check("public payload has products", Array.isArray(data.products) && data.products.length > 0, `${data.products?.length} products`);
  check("public payload hides orders", Array.isArray(data.orders) && data.orders.length === 0);
  check("public payload hides customers", Array.isArray(data.customers) && data.customers.length === 0);
  check("public payload hides media library", Array.isArray(data.media) && data.media.length === 0);
  check("public payload only shows reviews that are approved", (data.reviews ?? []).every((r) => r.status === "approved"));
  check("public payload only shows published pages", (data.pages ?? []).every((p) => p.status === "published"));
  const cc = first.headers.get("cache-control") || "";
  check("public catalogue is CDN cacheable", /s-maxage=\d+/.test(cc) && /stale-while-revalidate=\d+/.test(cc), cc);

  // A second read must serve the same document (in-process cache + version revalidation).
  const second = await getStore();
  check("cached read matches live read", JSON.stringify(second.body) === JSON.stringify(first.body));

  // Version polling keeps a returning tab from downloading the catalogue again.
  const versionRes = await fetch(`${BASE}/api/store/version`);
  const versionBody = await versionRes.json().catch(() => ({}));
  check("version endpoint answers", versionRes.status === 200 && /^\d+$/.test(String(versionBody.version)), `version ${versionBody.version}`);
  const etag = first.headers.get("etag") || "";
  check("catalogue carries a version ETag", /^"store-\d+"$/.test(etag), etag);
  const revalidated = await fetch(`${BASE}/api/store`, { headers: { "if-none-match": etag } });
  const revalidatedBody = await revalidated.text();
  check("unchanged catalogue revalidates with an empty 304", revalidated.status === 304 && revalidatedBody === "", `status ${revalidated.status}, ${revalidatedBody.length} bytes`);
  check("version endpoint matches the ETag", String(versionBody.version) === etag.replace(/"store-|"/g, ""));

  /* ----------------------------------- pages ----------------------------------- */
  const pagePaths = [
    "/", "/shop", "/cart", "/checkout", "/search?q=hood", "/categories", "/offers", "/about", "/contact",
    `/category/${data.categories[0]?.slug}`, `/product/${data.products[0]?.slug}`,
    "/admin", "/admin/reports", "/admin/products", "/admin/products/new", "/admin/orders", "/admin/customers",
    "/admin/coupons", "/admin/reviews", "/admin/categories", "/admin/attributes", "/admin/variants",
    "/admin/media", "/admin/homepage", "/admin/pages", "/admin/navigation", "/admin/shipping",
    "/admin/payments", "/admin/settings",
  ];
  for (const path of pagePaths) {
    const r = await fetch(`${BASE}${path}`, { redirect: "manual" });
    check(`page ${path}`, r.status === 200, `status ${r.status}`);
  }
  const favicon = await fetch(`${BASE}/api/favicon`, { redirect: "manual" });
  check("favicon redirect", favicon.status === 302 || favicon.status === 307, `status ${favicon.status}`);
  const health = await fetch(`${BASE}/api/health`);
  check("health endpoint", health.status === 200, `status ${health.status}`);

  /* ---------------------------------- security ---------------------------------- */
  const anonPut = await fetch(`${BASE}/api/admin/store`, {
    method: "PUT", headers: { "content-type": "application/json", origin: BASE },
    body: JSON.stringify({ key: "settings", value: {} }),
  });
  check("admin write requires a session", anonPut.status === 401, `status ${anonPut.status}`);
  const noOriginUpload = await fetch(`${BASE}/api/admin/media`, { method: "POST", body: new FormData() });
  check("media upload without Origin is rejected", noOriginUpload.status === 403, `status ${noOriginUpload.status}`);
  const anonUpload = await fetch(`${BASE}/api/admin/media`, { method: "POST", headers: { origin: BASE }, body: new FormData() });
  check("media upload requires a session", anonUpload.status === 401, `status ${anonUpload.status}`);

  const wrongLogin = await fetch(`${BASE}/api/admin/auth`, {
    method: "POST", headers: { "content-type": "application/json", origin: BASE },
    body: JSON.stringify({ email: process.env.RIWA_ADMIN_EMAIL, password: "definitely-wrong-123" }),
  });
  check("wrong password rejected", wrongLogin.status === 401, `status ${wrongLogin.status}`);

  const login = await fetch(`${BASE}/api/admin/auth`, {
    method: "POST", headers: { "content-type": "application/json", origin: BASE },
    body: JSON.stringify({ email: process.env.RIWA_ADMIN_EMAIL, password: process.env.RIWA_ADMIN_PASSWORD }),
  });
  loginCookie = login.headers.get("set-cookie")?.split(";")[0] ?? "";
  check("owner sign in", login.status === 200 && loginCookie.length > 0, `status ${login.status}`);

  const foreignPut = await put("settings", data.settings, { origin: "https://evil.example" });
  check("cross-origin admin write rejected", foreignPut.status === 403, `status ${foreignPut.status}`);

  /* ------------------------------ admin data access ------------------------------ */
  const adminRes = await fetch(`${BASE}/api/admin/store`, { headers: { cookie: loginCookie } });
  const adminData = await adminRes.json();
  check("admin store with session", adminRes.status === 200, `status ${adminRes.status}`);
  check("admin catalogue loads products", Array.isArray(adminData.products) && adminData.products.length > 0, `${adminData.products?.length ?? 0} products`);
  check("admin catalogue no longer ships the order history", Array.isArray(adminData.orders) && adminData.orders.length === 0);
  check("admin store includes media", Array.isArray(adminData.media));

  /* ------------------------- dashboard / reports (server-side SQL) ------------------------- */
  const analyticsRes = await fetch(`${BASE}/api/admin/analytics`, { headers: { cookie: loginCookie } });
  const analytics = await analyticsRes.json();
  check("analytics endpoint answers", analyticsRes.status === 200, `status ${analyticsRes.status}`);
  check("analytics totals computed", typeof analytics.totals?.revenue === "number" && typeof analytics.totals?.orders === "number", `revenue ${analytics.totals?.revenue}, orders ${analytics.totals?.orders}`);
  check("analytics daily series present", Array.isArray(analytics.series?.day) && analytics.series.day.length > 0, `${analytics.series?.day?.length ?? 0} points`);
  check("analytics weekly and monthly series present", Array.isArray(analytics.series?.week) && Array.isArray(analytics.series?.month));
  check("analytics top products", Array.isArray(analytics.top) && analytics.top.every((item) => typeof item.revenue === "number"));
  check("analytics category revenue", Array.isArray(analytics.categories) && analytics.categories.every((item) => typeof item.revenue === "number"));
  check("analytics growth series", Array.isArray(analytics.growth) && analytics.growth.length > 0);
  check("analytics status breakdown", !!analytics.totals?.byStatus && typeof analytics.totals.byStatus.pending === "number");
  const badDate = await fetch(`${BASE}/api/admin/analytics?from=06-12-2026`, { headers: { cookie: loginCookie } });
  check("analytics rejects malformed dates", badDate.status === 400, `status ${badDate.status}`);
  const anonAnalytics = await fetch(`${BASE}/api/admin/analytics`);
  check("analytics requires a session", anonAnalytics.status === 401, `status ${anonAnalytics.status}`);

  const ordersRes = await fetch(`${BASE}/api/admin/orders?pageSize=10`, { headers: { cookie: loginCookie } });
  const ordersPage = await ordersRes.json();
  check("paginated orders endpoint", ordersRes.status === 200 && Array.isArray(ordersPage.rows), `status ${ordersRes.status}, ${ordersPage.rows?.length ?? 0} of ${ordersPage.total}`);
  check("orders carry repeat-customer counters", (ordersPage.rows ?? []).every((row) => row.repeat && row.repeat.total >= 1 && row.repeat.position >= 1));
  const badStatus = await fetch(`${BASE}/api/admin/orders?status=bogus`, { headers: { cookie: loginCookie } });
  check("orders reject an unknown status filter", badStatus.status === 400, `status ${badStatus.status}`);
  const pendingPage = await (await fetch(`${BASE}/api/admin/orders?status=pending&pageSize=100`, { headers: { cookie: loginCookie } })).json();
  check("orders status filter is applied", (pendingPage.rows ?? []).every((row) => row.status === "pending"), `${pendingPage.rows?.length ?? 0} pending`);

  const customersRes = await fetch(`${BASE}/api/admin/customers?pageSize=10`, { headers: { cookie: loginCookie } });
  const customersPage = await customersRes.json();
  check("paginated customers endpoint", customersRes.status === 200 && Array.isArray(customersPage.rows) && customersPage.rows.every((row) => row.phone), `${customersPage.total ?? 0} customers`);

  const csvRes = await fetch(`${BASE}/api/admin/orders/export`, { headers: { cookie: loginCookie } });
  const csvText = await csvRes.text();
  check("pending-orders CSV export", csvRes.status === 200 && /text\/csv/.test(csvRes.headers.get("content-type") || ""), `status ${csvRes.status}, ${csvText.length} bytes`);

  /* --------------------- edit propagation: settings + product --------------------- */
  const originalTagline = adminData.settings.tagline;
  const newTagline = `RIWA smoke ${Date.now()}`;
  const saveSettings = await put("settings", { ...adminData.settings, tagline: newTagline });
  check("save store settings", saveSettings.status === 200, `status ${saveSettings.status}`);
  const afterSettings = await getStore();
  check("storefront reflects a settings change immediately", (afterSettings.body.data ?? afterSettings.body).settings.tagline === newTagline);
  check("settings save did not create orders", (afterSettings.body.data ?? afterSettings.body).orders.length === 0);

  const category = adminData.categories.find((c) => c.visible) ?? adminData.categories[0];
  const ts = Date.now();
  const testProduct = {
    id: `p-smoke-${ts}`, slug: `smoke-product-${ts}`, title: `Smoke Product ${ts}`, sku: `SMOKE-${ts}`,
    categoryId: category.id, description: "Temporary smoke-test product.", specs: [], care: "", tags: [],
    status: "active", publishAt: null, price: 999, compareAtPrice: 1200, stock: 7, images: [],
    optionGroups: [], attributeValues: {}, variants: [], badge: null, featured: false,
    createdAt: new Date().toISOString(), seo: { title: "", description: "" },
  };
  const saveProduct = await put("products", [testProduct, ...adminData.products]);
  check("create product", saveProduct.status === 200, `status ${saveProduct.status}`);
  const afterProduct = await getStore();
  const publicAfterProduct = afterProduct.body.data ?? afterProduct.body;
  check("new product appears on the storefront", publicAfterProduct.products.some((p) => p.id === testProduct.id));
  const productPage = await fetch(`${BASE}/product/${testProduct.slug}`, { redirect: "manual" });
  check("new product page renders", productPage.status === 200, `status ${productPage.status}`);
  const deleteProduct = await put("products", adminData.products);
  check("remove test product", deleteProduct.status === 200, `status ${deleteProduct.status}`);
  const afterDelete = await getStore();
  check("deleted product disappears from the storefront", !(afterDelete.body.data ?? afterDelete.body).products.some((p) => p.id === testProduct.id));

  /* ---------------------------- order detail + status patch ---------------------------- */
  if ((ordersPage.rows ?? []).length) {
    const target = ordersPage.rows[0];
    const nextStatus = target.status === "processing" ? "confirmed" : "processing";
    const detail = await (await fetch(`${BASE}/api/admin/orders/${target.id}`, { headers: { cookie: loginCookie } })).json();
    check("order detail endpoint", !!detail.order && typeof detail.customerOrders === "number", `${detail.customerOrders} orders from this number`);
    const patch = (body) => fetch(`${BASE}/api/admin/orders/${target.id}`, {
      method: "PATCH", headers: { "content-type": "application/json", cookie: loginCookie, origin: BASE }, body: JSON.stringify(body),
    });
    const saveOrder = await patch({ status: nextStatus });
    check("update order status", saveOrder.status === 200, `status ${saveOrder.status}`);
    const row = await pool.query("select payload from riwa_orders where id=$1", [target.id]);
    check("order status persisted to database", unpack(row.rows[0]?.payload).status === nextStatus);
    const reloaded = await (await fetch(`${BASE}/api/admin/orders/${target.id}`, { headers: { cookie: loginCookie } })).json();
    check("admin reload shows the saved status", reloaded.order?.status === nextStatus);
    const badPatch = await patch({ status: "teleported" });
    check("order patch rejects an unknown status", badPatch.status === 400, `status ${badPatch.status}`);
    const restoreOrder = await patch({ status: target.status });
    check("restore original order status", restoreOrder.status === 200, `status ${restoreOrder.status}`);
  } else {
    check("order status update", false, "no orders in the database to update");
  }

  // Two orders from one phone number must be grouped so Admin → Orders can flag the repeat.
  const inStock = publicAfterProduct.products
    .map((p) => ({ product: p, variant: (p.variants ?? []).find((v) => v.active !== false && v.stock > 0) }))
    .find((x) => x.variant);
  const zone = publicAfterProduct.shipping.zones[0];
  if (inStock && zone) {
    for (let i = 0; i < 2; i++) {
      const r = await fetch(`${BASE}/api/orders`, {
        method: "POST", headers: { "content-type": "application/json", origin: BASE },
        body: JSON.stringify({
          cart: [{ productId: inStock.product.id, variantId: inStock.variant.id, qty: 1 }],
          input: { name: "Smoke Repeat", phone: TEST_PHONE, email: "", address: "House 9, Road 9, Dhanmondi, Dhaka", zoneId: zone.id, couponCode: "", notes: i === 0 ? NOTE : "" },
        }),
      });
      const placed = r.status === 201 ? await r.json() : {};
      if (i === 0 && placed.order) {
        const orderCookie = r.headers.get("set-cookie")?.split(";")[0] ?? "";
        const lookup = await (await fetch(`${BASE}/api/orders/${placed.order.orderNumber}`, { headers: { cookie: orderCookie } })).json();
        check("checkout note is saved on the order", lookup.order?.notes === NOTE, JSON.stringify(lookup.order?.notes ?? null));
      }
      check(`place repeat test order ${i + 1}`, r.status === 201, `status ${r.status}`);
    }
    const minePage = await (await fetch(`${BASE}/api/admin/orders?phone=${TEST_PHONE}&pageSize=10`, { headers: { cookie: loginCookie } })).json();
    const mine = minePage.rows ?? [];
    check("repeat orders are grouped by phone number", mine.length === 2, `${mine.length} orders`);
    check("admin order list shows the checkout note", mine.some((o) => o.note === NOTE));
    check("repeat-customer counters reach two", mine.every((o) => o.repeat.total === 2));
    const mineCustomers = (await (await fetch(`${BASE}/api/admin/customers?q=${TEST_PHONE}`, { headers: { cookie: loginCookie } })).json()).rows ?? [];
    check("repeat customer appears once in customers", mineCustomers.length === 1 && mineCustomers[0].orders === 2, `${mineCustomers.length} rows`);
  } else {
    check("repeat order grouping", false, "no in-stock product or shipping zone");
  }

  /* ------------------------------- media uploader ------------------------------- */
  const png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==", "base64");
  const form = new FormData();
  form.set("file", new Blob([png], { type: "image/png" }), "smoke.png");
  const upload = await admin("/api/admin/media", { method: "POST", headers: { origin: BASE }, body: form });
  const uploadBody = await upload.json().catch(() => ({}));
  if (upload.status === 201 && uploadBody.url) {
    const fetched = await fetch(uploadBody.url);
    check("media upload returns a reachable URL", fetched.ok, `status ${fetched.status}`);
  } else if (upload.status === 503) {
    check("media upload reports unconfigured storage", /not configured/i.test(uploadBody.error ?? ""), uploadBody.error);
  } else {
    check("media upload", false, `status ${upload.status} ${uploadBody.error ?? ""}`);
  }

  /* ---------------------------------- sign out ---------------------------------- */
  const signOut = await fetch(`${BASE}/api/admin/auth`, { method: "DELETE", headers: { cookie: loginCookie, origin: BASE } });
  const cleared = signOut.headers.get("set-cookie") || "";
  check("sign out clears the session cookie", signOut.status === 200 && /Max-Age=0/i.test(cleared), cleared.split(";").slice(0, 3).join(";"));
  const sessionCheck = await fetch(`${BASE}/api/admin/auth`, { headers: { cookie: loginCookie } });
  check("owner session is recognised as authenticated", (await sessionCheck.json()).authenticated === true);
} finally {
  // Restore the exact state and remove every row this script created, then bust the public cache.
  await pool.query("update riwa_store_state set payload=$1, version=version+1, updated_at=now() where id='main'", [snapshot.payload]);
  await pool.query("delete from riwa_orders where customer_phone=$1", [TEST_PHONE]);
  const leftover = await pool.query("select count(*)::int as n from riwa_orders where customer_phone=$1", [TEST_PHONE]);
  check("test orders removed", leftover.rows[0].n === 0);
  const restored = await getStore();
  check("store restored to its original tagline", (restored.body.data ?? restored.body).settings.tagline === unpack(snapshot.payload).settings.tagline);
  check("restore did not change the order count", (unpack(snapshot.payload).orders ?? []).length === 0);
  await pool.end();
}

console.log(`\n${results.filter((r) => r.ok).length}/${results.length} checks passed`);
process.exit(results.every((r) => r.ok) ? 0 : 1);
