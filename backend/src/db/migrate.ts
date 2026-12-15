import 'dotenv/config';
import path from 'node:path';
import { Pool } from 'pg';
import { drizzle } from 'drizzle-orm/node-postgres';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import { env } from '../config/env';
import * as schema from './schema';

/**
 * Applies every SQL file in ./migrations in order, tracked in
 * drizzle.__drizzle_migrations. Safe to run repeatedly.
 */
async function main(): Promise<void> {
  const folder = path.resolve(__dirname, '../../migrations');
  const connectionString = env.DATABASE_URL_UNPOOLED || env.DATABASE_URL;
  const pool = new Pool({
    connectionString,
    max: 1,
    ssl: connectionString.includes('sslmode=disable') ? false : { rejectUnauthorized: false },
  });
  const db = drizzle(pool, { schema });

  console.log(`Applying migrations from ${folder}`);
  try {
    await migrate(db, { migrationsFolder: folder });
    console.log('Migrations applied.');
  } finally {
    await pool.end();
  }
}

main().catch((error) => {
  console.error('Migration failed:', error);
  process.exit(1);
});
