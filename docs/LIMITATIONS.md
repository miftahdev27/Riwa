# Release scope and integrations

## Included

- PostgreSQL persistence for the single-store catalogue, store settings, coupons, homepage, reviews and order records.
- One-time starter-data bootstrap with the existing 50 products, 11 categories, coupons, homepage content and initial sales/customer records. Later Admin edits persist in PostgreSQL.
- Owner login using server-side environment credentials and a signed HttpOnly session cookie.
- Owner-only store mutation and media upload endpoints.
- Server-side checkout validation, price calculation, coupon checks and stock decrement in a database transaction.
- Public API hides draft products, hidden categories, private order/customer data and unapproved reviews.
- S3-compatible upload endpoint for JPG, PNG, WebP and AVIF images (8 MB maximum).
- Meta Pixel PageView, ViewContent, AddToCart, InitiateCheckout, Search and Purchase browser events; optional server-side Purchase event with a shared event ID.

## Requires configuration or external integration

- Database, Owner credentials and object-storage credentials must be supplied by the operator.
- The image fetch script needs network access to Pexels and the `sharp` dependency. The operator may instead upload their own licensed images through Admin.
- bKash/Nagad/card gateways are not integrated; Cash on Delivery is the enabled checkout method.
- Courier API dispatch and automated email/WhatsApp/SMS notifications are not integrated; courier details remain manual fields.
- Customer accounts and cross-device customer order history are not included; guest checkout is supported.
- Legal/privacy/cookie-consent workflow is not included. Confirm the correct privacy notice and obtain any required consent before enabling advertising measurement.

## Architecture note

The current first-release store catalogue and settings are stored in one PostgreSQL JSON snapshot, while orders are stored as individual rows and updated under a transaction lock. This is a pragmatic single-store baseline. For sustained high order volume or multiple operators, move products, variants, categories, inventory and audit history to normalized relational tables before scaling further.
