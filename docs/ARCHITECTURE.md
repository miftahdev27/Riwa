# RIWA architecture

## Runtime flow

- Next.js App Router renders the storefront and Owner admin.
- `StoreProvider` reads public storefront state from `/api/store`; authenticated admin state comes from `/api/admin/store`.
- Public reads use a process-level snapshot cache revalidated by the state version and never read the order table; `/api/store` is CDN cacheable. See `docs/PERFORMANCE_EGRESS.md`.
- Public API returns only active products in visible categories, published pages, approved reviews and public configuration. It never returns orders, customer records or private media records.
- Owner write operations go through `/api/admin/store` and are guarded by the HttpOnly signed Owner session and same-origin checks.
- Checkout sends only cart identifiers/quantities and customer input to `/api/orders`. The server re-reads the database state, validates product publication, options, stock, coupon, shipping and COD, recomputes totals, then writes the order and stock changes in one PostgreSQL transaction.

## PostgreSQL tables

- `riwa_store_state`: one JSON text snapshot for categories, attributes, products, shipping, payments, coupons, homepage, navigation, pages, media metadata, reviews and settings.
- `riwa_orders`: one row per order, indexed by creation time and uniquely keyed by order number. Customer directory data is derived from real order records.

The singleton state row is locked during checkout to serialize stock/coupon updates. This is suitable for an initial single-store deployment with modest order concurrency. It is not a substitute for a normalized inventory ledger at large scale.

## Guest state

Cart, wishlist, anonymous browser ID and recent order number list use first-party browser storage. This is intentional and optional; it is not used as the source of truth for product prices, stock, discounts or orders. Customer accounts are not implemented. The latest order details are held in provider memory for the immediate confirmation page; refreshing that page does not provide public access to private order records.

## Owner authentication

The single Owner account is configured with `RIWA_ADMIN_EMAIL`, `RIWA_ADMIN_PASSWORD` and `RIWA_ADMIN_SECRET`. Sessions are HMAC-signed, HttpOnly, SameSite=Strict and expire after 12 hours. Writes require same-origin requests. Protect the admin route with hosting/WAF rate limits and keep environment secrets private.

## Marketing events

The Owner configures the browser Pixel ID and enable/disable state in Admin → Store settings → Marketing & analytics. The same order ID is used as Purchase `eventID` in the browser and Conversions API event for deduplication. The server-side access token and Graph API version are read only from private server environment variables.

## Media

Admin uploads use the S3 API and return a public asset URL. Configure an S3-compatible bucket and public CDN/base URL before uploads are enabled.
