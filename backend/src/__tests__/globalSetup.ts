import path from 'node:path';
import { Pool } from 'pg';
import { drizzle } from 'drizzle-orm/node-postgres';
import { migrate } from 'drizzle-orm/node-postgres/migrator';

/**
 * Prepares the test database once per Jest run:
 * migrate, then empty every table so suites start from a known state.
 */
export default async function globalSetup(): Promise<void> {
  const connectionString =
    process.env.TEST_DATABASE_URL ??
    'postgresql://postgres:postgres@localhost:5432/corepress_test';

  const pool = new Pool({
    connectionString,
    ssl: connectionString.includes('sslmode=disable') ? false : { rejectUnauthorized: false },
  });

  try {
    await migrate(drizzle(pool), {
      migrationsFolder: path.resolve(__dirname, '../../migrations'),
    });

    await pool.query(
      'truncate table activity_logs, media, posts, pages, categories, settings, users restart identity cascade'
    );
  } finally {
    await pool.end();
  }
}
