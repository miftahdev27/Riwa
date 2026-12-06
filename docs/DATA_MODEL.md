# RIWA data model

The application uses portable string IDs, integer BDT values and ISO timestamps. The current production persistence layer stores the store configuration/catalogue snapshot in `riwa_store_state` and individual orders in `riwa_orders`.

The first bootstrap imports the package's starter data: 50 products, 11 categories, product attributes/options, coupons, homepage sections, navigation, pages and starter order/customer history. The starter records are copied into PostgreSQL once and then treated like normal editable store records. A migration marker prevents them from being reinserted on subsequent boots.

Customer profiles are derived from order customer details, keyed by phone number. Checkout recalculates price and stock on the server and updates inventory and the order in one transaction.

`src/db/schema.ts` documents a normalized relational model for a later high-volume migration. It is not yet the active persistence implementation.
