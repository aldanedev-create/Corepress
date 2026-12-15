import { drizzle, type NodePgDatabase } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import { attachDatabasePool } from '@vercel/functions';
import { env } from '../config/env';
import * as schema from './schema';

export type Database = NodePgDatabase<typeof schema>;

/**
 * Vercel reuses a warm lambda container, so a per-invocation Pool would leak
 * connections. We cache the pool on globalThis and reuse it across invocations.
 * Neon's `-pooler` endpoint does the real connection pooling on their side.
 */
const globalForDb = globalThis as unknown as {
  __corepressPool?: Pool;
  __corepressDb?: Database;
};

function createPool(): Pool {
  return new Pool({
    connectionString: env.DATABASE_URL,
    max: env.isProduction ? 3 : 10,
    idleTimeoutMillis: 30_000,
    connectionTimeoutMillis: 10_000,
    ssl: env.DATABASE_URL.includes('sslmode=disable') ? false : { rejectUnauthorized: false },
  });
}

export const pool = globalForDb.__corepressPool ?? createPool();
export const db: Database = globalForDb.__corepressDb ?? drizzle(pool, { schema });

if (process.env.VERCEL) {
  attachDatabasePool(pool);
}

if (!env.isProduction) {
  // Keep a single pool in dev with hot reload; in production the lambda keeps it warm.
  globalForDb.__corepressPool = pool;
  globalForDb.__corepressDb = db;
}

/** Cheap round-trip used by /api/health. */
export async function pingDatabase(): Promise<boolean> {
  try {
    await pool.query('select 1');
    return true;
  } catch {
    return false;
  }
}

export { schema };
