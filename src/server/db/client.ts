import "server-only";
import { Pool, type QueryResultRow } from "pg";
import { env } from "../config/env";

// Keep one pool across hot reloads in development.
const store = globalThis as unknown as { qitaPool?: Pool };

function createPool() {
  const pool = new Pool({
    connectionString: env().DATABASE_URL,
    max: 5,
    idleTimeoutMillis: 30_000,
    connectionTimeoutMillis: 10_000,
    statement_timeout: 8000,
  });
  // Neon sleeps when idle and closes open connections. Without a listener that would stop the whole server.
  pool.on("error", (e) => console.warn("Idle database connection closed:", e.message));
  return pool;
}
const pool = () => (store.qitaPool ??= createPool());

export async function query<T extends QueryResultRow>(sql: string, params: unknown[] = []): Promise<T[]> {
  return (await pool().query<T>(sql, params)).rows;
}
