import { Pool, type PoolClient } from "pg";

const globalForRiwaDb = globalThis as typeof globalThis & { __riwaPostgresPool?: Pool };

export function getPool(): Pool {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) throw new Error("DATABASE_URL is not configured. Add it to the server environment before using RIWA database features.");
  if (!globalForRiwaDb.__riwaPostgresPool) {
    globalForRiwaDb.__riwaPostgresPool = new Pool({
      connectionString,
      max: Number(process.env.DATABASE_POOL_MAX || 10),
      idleTimeoutMillis: 30_000,
      connectionTimeoutMillis: 10_000,
      // Hosted providers such as Supabase sign with their own CA, so certificate verification is opt-in.
      ssl: process.env.DATABASE_SSL === "true" ? { rejectUnauthorized: process.env.DATABASE_SSL_STRICT === "true" } : undefined,
    });
  }
  return globalForRiwaDb.__riwaPostgresPool;
}

export type { PoolClient };
