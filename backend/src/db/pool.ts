import { Pool } from "pg";
import { env } from "../config/env";

function shouldUseSsl(connectionString: string): boolean {
  // Local Postgres typically does not use SSL. Supabase/hosted Postgres usually does.
  try {
    const url = new URL(connectionString);
    const host = url.hostname.toLowerCase();
    const isLocal = host === "localhost" || host === "127.0.0.1" || host === "::1";
    return !isLocal;
  } catch {
    // If URL parsing fails, default to SSL for safety with hosted DBs.
    return true;
  }
}

export const pool = new Pool({
  connectionString: env.databaseUrl || undefined,
  ssl: env.databaseUrl && shouldUseSsl(env.databaseUrl)
    ? { rejectUnauthorized: false }
    : undefined,
  connectionTimeoutMillis: 5000,
  query_timeout: 10000,
  idleTimeoutMillis: 30000,
});

pool.on("error", (err) => {
  console.error("[db] Unexpected pool error:", err.message);
});

export async function assertDatabaseConnection(): Promise<void> {
  if (!env.databaseUrl) {
    console.warn("[db] DATABASE_URL is not set. Auth/database routes will fail until it is configured.");
    return;
  }
  try {
    const client = await pool.connect();
    try {
      await client.query("select 1");
      console.log("[db] PostgreSQL connection OK");
    } finally {
      client.release();
    }
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.warn(`[db] Could not connect to PostgreSQL at startup: ${message}`);
    console.warn("[db] Server will continue to start; database routes will fail until the connection is fixed.");
  }
}
