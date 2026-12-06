import fs from "node:fs/promises";
import path from "node:path";
import dotenv from "dotenv";
import pg from "pg";

dotenv.config({ path: ".env.local", quiet: true });
dotenv.config({ quiet: true });

const url = process.env.DATABASE_URL;
if (!url) {
  console.error("DATABASE_URL is required to back up the store.");
  process.exit(1);
}

const { Pool } = pg;
const pool = new Pool({
  connectionString: url,
  ssl: process.env.DATABASE_SSL === "true" ? { rejectUnauthorized: process.env.DATABASE_SSL_STRICT === "true" } : undefined,
});

try {
  const state = await pool.query("SELECT id, payload, version, updated_at FROM riwa_store_state WHERE id = 'main'");
  const orders = await pool.query("SELECT id, order_number, created_at, customer_phone, payload FROM riwa_orders ORDER BY created_at DESC");
  const directory = path.join(process.cwd(), "backups");
  await fs.mkdir(directory, { recursive: true });
  const stamp = new Date().toISOString().replace(/[:.]/g, "-");
  const file = path.join(directory, `riwa-store-${stamp}.json`);
  const snapshot = {
    createdAt: new Date().toISOString(),
    note: "Raw riwa_store_state and riwa_orders rows. Payloads may be plain JSON or gz:<base64>.",
    state: state.rows[0] ?? null,
    orders: orders.rows,
  };
  await fs.writeFile(file, JSON.stringify(snapshot), "utf8");
  console.log(`Backup written: ${file} (${orders.rowCount} order rows, state row ${state.rows[0] ? "present" : "missing"})`);
} finally {
  await pool.end();
}
