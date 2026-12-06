# Database egress & scaling plan

The store keeps one JSON snapshot in `riwa_store_state` and one row per order in `riwa_orders`. Every
storefront visit needs the catalogue; orders are private. The goal is to keep the catalogue cheap to read,
keep order data out of public reads, and let a CDN absorb repeat traffic.

## What changed

1. **Public reads no longer touch the order table.** `readPublicStoreState()` reads the storefront snapshot
   only, and `publicStoreState()` already strips orders, customers and media. Previously `/api/store` read
   the entire `riwa_orders` table on every visit even though the result was discarded.
2. **In-process cache with version revalidation.** The public snapshot is cached per server process. Each
   request runs one tiny `SELECT version FROM riwa_store_state` (~50 bytes) and only transfers the full
   snapshot when the version changed, i.e. after an Owner save or a new order. Concurrent cache misses are
   coalesced into a single read.
3. **CDN-ready cache headers.** `/api/store` responds with
   `Cache-Control: public, max-age=60, s-maxage=3600, stale-while-revalidate=86400`. The catalogue is kept
   in memory across client-side navigation, so a browser may reuse it for a minute and a CDN can serve it for
   an hour without touching Postgres. Forced refreshes (new order, Owner edit) append a query string and are
   never masked by that cache. The ETag is the state version, so an expired copy still revalidates with a
   bodyless 304. Optimised product images keep a 31-day cache (`images.minimumCacheTTL`).
4. **No catalogue download per navigation.** The provider used to re-fetch `/api/store` on every route
   change. It now reuses the catalogue in memory and only re-reads it on a fresh load, after returning from
   Admin, after an order, or when the tiny version endpoint reports a change.
5. **Checkout read cost is flat.** `mutateCheckout()` reads the catalogue snapshot plus the recent
   `order_number` column (about 200 short strings) and writes exactly one order row. It never loads the
   growing order history, so checkout egress is the same with 90 orders or 90,000.
6. **Writes only touch changed orders.** `syncOrders()` compares the logical JSON of each order (previously
   it compared JSON to a gzipped value, so it rewrote every loaded order on every save) and upserts/deletes
   only rows that changed. Admin saves that are not the Orders screen load a single recent row instead of the
   full order table.
7. **One-time compression migration.** Rows written before gzip packing existed are rewritten as `gz:`
   payloads once, behind the `payload-compression-v1` marker.
8. **Storefront reloads after Owner edits.** The provider re-reads the catalogue when the tab regains focus
   or visibility and when navigating from Admin back to the storefront, so changes no longer need repeated
   manual refreshes.

## Measured payloads (live data: 50 products, 91 orders, 2026-12-06)

| Document | Size |
| --- | --- |
| Public catalogue JSON response (raw, before HTTP compression) | ~151 KB |
| `/api/store` response with gzip | 18.6 KB |
| `riwa_store_state` payload (gzipped `gz:` text, measured) | 26,323 bytes (~26 KB; was ~157 KB plain) |
| 91 order payloads (gzipped, measured) | 63,429 bytes total (~697 bytes/order) |
| 91 `summary` JSONB values (measured) | 45,619 bytes total (~501 bytes/order) |
| `/api/admin/analytics` response | 3.4 KB |
| `/api/admin/orders?pageSize=25` response | ~10 KB per page |
| `/api/admin/store?scope=catalogue` response | catalogue only, no order rows |

Before: a storefront page load cost a full state read plus the whole order table (~235 KB of database
egress) even though the order rows were thrown away. At 15,000 visitors × 4 page views that is roughly
14 GB/month of database egress, well over the free tier.

After: the same traffic transfers only the version number (~50 bytes per focus/navigation check), plus one
~26 KB gzipped state read per server-process cache miss (the public JSON response stays ~151 KB and can be
HTTP-compressed by the proxy/CDN), and after an order a single-state read plus ~200 order numbers. A CDN in
front of the app cuts origin catalogue requests to roughly one per hour per edge location, independent of
visitor count.

Checkout is the only write that happens on every order. It transfers the ~26 KB gzipped state snapshot and
recent order numbers (~5 KB) and writes one order row. At 4,000 orders/month that is about **120 MB/month**
of checkout reads, not the 365 MB/month that 400 orders/day would imply.

The admin panel no longer downloads the order history. `/api/admin/store?scope=catalogue` returns the
catalogue only; `/api/admin/orders` and `/api/admin/customers` return 25 rows per page; `/api/admin/analytics`
returns pre-aggregated totals; and CSV export streams the filtered rows. A typical admin session now costs a
few hundred KB instead of megabytes that grew with every order.

## Capacity notes

- Admin analytics, order listing, order detail, customers and CSV export are server-side and paginated. The
  Dashboard/Reports screens read `/api/admin/analytics`; the Orders and Customers screens read paginated
  endpoints. No admin request loads the whole order table.
- The `summary` JSONB column duplicates the small set of fields needed for SQL sort/filter/aggregate:
  status, totals, customer name/phone/zone, note and item quantities/categories. It is additive; the gzipped
  order payload remains the source of truth. The one-time `order-summary-v1` backfill runs in batches of 250
  rows.
- At 4,000 orders/month, order payload + summary + indexes grow by roughly **7–9 MB/month**, so the 500 MB
  Free-plan database lasts about **5 years**. Archiving is not required at this volume; add it only if the
  order table later approaches the 500 MB limit.
- `src/db/schema.ts` already contains the normalized model (products, variants, orders, order_items) for a
  later migration; it is not the active persistence layer.
- Put the app behind a CDN/proxy (Cloudflare or similar) and cache `/api/store` plus the static assets. Do not
  cache any `/api/admin/*` or `/api/orders*` route; they are session-bound and already send `no-store`.

## Recommended CDN cache rule

```
URL path equals /api/store        -> cache, edge TTL 1h, respect origin Cache-Control
URL path starts with /api/admin   -> bypass cache
URL path starts with /api/orders  -> bypass cache
/brand/*, /images/*, /_next/static/* -> cache, long TTL (immutable)
```

## Supabase Free-tier capacity (measured 2026-12-06)

The Free plan currently includes **5 GB database egress/month, 500 MB database size, unlimited API
requests, 50,000 MAU, 5 GB cached egress (Storage) and 1 GB file storage**. A Free project is paused after
7 days without activity. Product images live in S3, so they do not consume Supabase egress or storage.

Measured on this build:

| Measurement | Size |
| --- | --- |
| `/api/store` response, gzip | **18,656 bytes** (~18.6 KB) |
| `/api/store` response, identity | 154,385 bytes (~151 KB) |
| One fresh public snapshot read from Postgres | **26,323 bytes** (gzipped `gz:` payload) |
| `/api/store/version` response | 16 bytes plus a tiny version `SELECT` |
| One order row | 697 bytes gzipped payload + 501 bytes summary = **~1.2 KB** |
| Checkout database read | ~26 KB snapshot + ~4.4 KB for 200 order numbers |

Only the snapshot reads, version queries and SQL aggregates leave Postgres. The `/api/store` response itself
is served by the app server or CDN, so it counts toward hosting bandwidth, not Supabase egress. Keep gzip or
Brotli enabled at the app server/proxy either way; without compression that response is ~151 KB.

### At 15,000 visitors/month and 3,000–4,000 orders/month

- Checkout reads: 4,000 orders × (26 KB + 4.4 KB) ≈ **122 MB/month**.
- Version checks on focus/visibility: tens of thousands of tiny queries, roughly **5–20 MB/month**.
- Admin sessions: catalogue ~26 KB, analytics ~3.4 KB, a few paginated order/customer pages (~10 KB each).
  Even 100 owner sessions/month is well under **50 MB/month**.
- Catalogue cache misses: each Owner save invalidates the in-process cache; the next storefront read is
  another 26 KB. Even a few thousand misses is only tens of MB.

**Total: roughly 200–300 MB/month, comfortably inside the 5 GB egress allowance.** The egress ceiling is
not the binding constraint at this traffic level; database growth is the long-term limit.

### Database growth

At 4,000 orders/month, each order adds ~1.2 KB of payload + summary before Postgres row headers, indexes and
table bloat. Including overhead, expect roughly **7–9 MB/month**. The 500 MB Free-plan database therefore
lasts about **5 years** at this volume. At 3,000 orders/month it lasts longer. No archive job is needed now;
revisit only if the order table later approaches 500 MB.

Note that 15,000 visitors/month with 4,000 orders/month is a 27% conversion rate, which is optimistic for a
normal store. The database and egress estimates are driven mainly by the order count, not the visitor count.

### Keeping the Free project awake

A Free project pauses after 7 days without database activity. Schedule one daily request to
`/api/health` (it runs `SELECT version FROM riwa_store_state`), or rely on daily storefront traffic.
Do not use an expensive query for the keep-alive.
