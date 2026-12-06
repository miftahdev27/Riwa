import dotenv from "dotenv";
import pg from "pg";

dotenv.config({ path: ".env.local", quiet: true });
dotenv.config({ quiet: true });

const { Pool } = pg;
const url = process.env.DATABASE_URL;
if (!url) {
  console.error("DATABASE_URL is required. Add your PostgreSQL connection string, then run npm run db:migrate.");
  process.exit(1);
}
const pool = new Pool({ connectionString: url, ssl: process.env.DATABASE_SSL === "true" ? { rejectUnauthorized: process.env.DATABASE_SSL_STRICT === "true" } : undefined });
try {
  await pool.query(`CREATE TABLE IF NOT EXISTS riwa_store_state (
    id TEXT PRIMARY KEY CHECK (id = 'main'),
    payload TEXT NOT NULL,
    version BIGINT NOT NULL DEFAULT 1,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
  )`);
  await pool.query(`CREATE TABLE IF NOT EXISTS riwa_orders (
    id TEXT PRIMARY KEY,
    order_number TEXT NOT NULL UNIQUE,
    created_at TIMESTAMPTZ NOT NULL,
    customer_phone TEXT NOT NULL,
    payload TEXT NOT NULL
  )`);
  await pool.query("CREATE INDEX IF NOT EXISTS riwa_orders_created_at_idx ON riwa_orders (created_at DESC)");
  console.log("RIWA PostgreSQL tables are ready. The first app request inserts the starter catalogue and sales history exactly once.");
} finally {
  await pool.end();
}
