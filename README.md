# RIWA Storefront

Single-store Next.js commerce application for RIWA. It includes an editable starter catalogue and starter sales history, owner-only Admin, guest cart/checkout, Cash on Delivery, media uploads to S3-compatible storage and Meta Pixel events.

## First setup

1. Copy `.env.example` to `.env.local` and set the PostgreSQL, Owner and object-storage credentials.
2. Install dependencies with `npm install`.
3. Run `npm run db:migrate` to create the PostgreSQL tables.
4. Run `npm run images` once before the first production build to download and optimise the licensed starter catalogue imagery from Pexels. Alternatively, upload your own product and category photos through Admin → Media and replace the starter image selections.
5. Run `npm run typecheck`, `npm test`, `npm run lint` and `npm run build`.
6. Start with `npm run start`; open `/admin` and sign in with the Owner credentials from the server environment.

## Starter content and database

The package keeps its starter products, categories, coupons, homepage content, and initial sales/customer records. On the first database bootstrap, these are inserted into PostgreSQL once. The app then reads the database as the source of truth. Owner edits are persisted and are not reset on later deploys or restarts. A one-time upgrade also restores the starter catalogue and missing default content when upgrading from the earlier incomplete RIWA package, while retaining non-empty Owner-edited records.

The initial sales/customer records are editable starter records to let the dashboard and reports be previewed immediately. Replace or delete them from Admin before real business reporting. They appear as normal editable order records in Admin and can be replaced with real order history as the store begins trading.

## Runtime settings

Required server variables: `DATABASE_URL`, `RIWA_ADMIN_EMAIL`, `RIWA_ADMIN_PASSWORD` (14+ characters), and `RIWA_ADMIN_SECRET` (32+ characters). Use `DATABASE_SSL=true` only when required by the database provider.

Image uploads require `S3_ENDPOINT`, `S3_BUCKET`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY` and `S3_PUBLIC_BASE_URL`; `S3_REGION=auto` is supported for Cloudflare R2. Set the public Pixel ID and enable it inside Admin → Store settings → Marketing & analytics. Optional Meta Conversions API requires server-only `META_ACCESS_TOKEN` and `META_GRAPH_API_VERSION`.

## Commerce scope

Guest checkout and Cash on Delivery are supported. Customer accounts, bKash/Nagad gateways, courier API dispatch, automated notifications and customer live tracking are not enabled in this release. Courier references can be managed manually in Admin. Review the store's contact details, delivery/return/privacy/terms copy and tax/legal requirements before accepting real orders.

## Important release note

This is a production-oriented code package, not proof of a completed deployment. Database credentials, storage credentials, domain/SSL, product photos, legal/contact details and Meta configuration must be supplied in the hosting environment. Run all verification commands in the target deployment environment before launch.
