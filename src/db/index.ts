import { Pool, type PoolClient } from "pg";

const globalForRiwaDb = globalThis as typeof globalThis & { __riwaPostgresPool?: Pool };

/**
 * Hosted Postgres (Supabase's session pooler, PgBouncer, RDS proxy…) rejects new connections with
 * `EMAXCONNSESSION` / "max clients reached in session mode" once its own client cap is hit. Every
 * serverless instance keeps its own pool, so a few concurrent dashboard requests could open more
 * sessions than the provider allows and the Dashboard failed to load.
 *
 * Keeping the per-instance pool tiny, releasing idle sessions quickly and retrying a refused acquire
 * with backoff keeps the whole fleet inside that limit. `DATABASE_POOL_MAX` can still raise it.
 */
const DEFAULT_POOL_MAX = 2;
const MAX_ALLOWED_POOL = 10;
/** Session-mode poolers hand out one server client per connection and cap the whole project (Supabase: 15). */
const POOLED_SESSION_MAX = 2;

function isPooledConnection(connectionString: string): boolean {
  try {
    const url = new URL(connectionString);
    return /(^|\.)pooler\./i.test(url.hostname) || /pgbouncer/i.test(url.hostname) || url.port === "6543" || url.port === "6432";
  } catch { return false; }
}
const ACQUIRE_ATTEMPTS = 4;

type ConnectCallback = (error: Error | undefined, client: PoolClient, done: (release?: Error | boolean) => void) => void;

function errorText(error: unknown): string {
  if (!(error instanceof Error)) return String(error ?? "");
  return `${(error as Error & { code?: string }).code ?? ""} ${error.message}`;
}

function isTransientConnectionError(error: unknown): boolean {
  return /EMAXCONNSESSION|max clients reached|too many clients|remaining connection slots|timeout exceeded when trying to connect|ECONNRESET|ECONNREFUSED|EPIPE|Connection terminated|server closed the connection/i.test(errorText(error));
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

function createPool(): Pool {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) throw new Error("DATABASE_URL is not configured. Add it to the server environment before using RIWA database features.");
  const configured = Number(process.env.DATABASE_POOL_MAX);
  const requested = Number.isFinite(configured) && configured > 0 ? Math.floor(configured) : DEFAULT_POOL_MAX;
  // An env value meant for a direct Postgres connection (often 10) must not reopen the session-pooler flood.
  const max = isPooledConnection(connectionString) ? Math.min(requested, POOLED_SESSION_MAX) : Math.min(requested, MAX_ALLOWED_POOL);
  const pool = new Pool({
    connectionString,
    max,
    idleTimeoutMillis: 5_000,
    connectionTimeoutMillis: 15_000,
    allowExitOnIdle: true,
    // Hosted providers such as Supabase sign with their own CA, so certificate verification is opt-in.
    ssl: process.env.DATABASE_SSL === "true" ? { rejectUnauthorized: process.env.DATABASE_SSL_STRICT === "true" } : undefined,
  });
  pool.on("error", (error) => console.error("RIWA database pool error:", error));

  // `pool.query()` acquires its client through `pool.connect()`, so wrapping the acquire covers plain
  // queries and explicit transactions alike. A refused acquire never sent any SQL, so a retry is safe.
  const acquire = pool.connect.bind(pool) as () => Promise<PoolClient>;
  const acquireWithRetry = async (): Promise<PoolClient> => {
    let lastError: unknown;
    for (let attempt = 1; attempt <= ACQUIRE_ATTEMPTS; attempt += 1) {
      try {
        return await acquire();
      } catch (error) {
        lastError = error;
        if (attempt === ACQUIRE_ATTEMPTS || !isTransientConnectionError(error)) throw error;
        // 150ms, 400ms, 900ms (± jitter): long enough for a busy pooler to free a session.
        await sleep(150 * 2 ** (attempt - 1) + Math.floor(Math.random() * 100));
      }
    }
    throw lastError;
  };

  const patchedConnect = (callback?: ConnectCallback): unknown => {
    if (!callback) return acquireWithRetry();
    acquireWithRetry().then(
      (client) => callback(undefined, client, client.release.bind(client)),
      (error: Error) => callback(error, undefined as unknown as PoolClient, () => undefined),
    );
    return undefined;
  };
  pool.connect = patchedConnect as unknown as Pool["connect"];

  return pool;
}

export function getPool(): Pool {
  if (!globalForRiwaDb.__riwaPostgresPool) globalForRiwaDb.__riwaPostgresPool = createPool();
  return globalForRiwaDb.__riwaPostgresPool;
}

export type { PoolClient };
