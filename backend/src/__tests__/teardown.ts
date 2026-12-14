import { pool } from '../db';

/**
 * Each Jest test file gets its own module registry, so it also gets its own
 * Postgres pool. Close it or Jest hangs on the open handle.
 */
afterAll(async () => {
  await pool.end().catch(() => undefined);
});
