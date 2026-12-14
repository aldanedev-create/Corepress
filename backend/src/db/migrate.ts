import 'dotenv/config';
import path from 'node:path';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import { db, pool } from './index';

/**
 * Applies every SQL file in ./migrations in order, tracked in
 * drizzle.__drizzle_migrations. Safe to run repeatedly.
 */
async function main(): Promise<void> {
  const folder = path.resolve(__dirname, '../../migrations');
  console.log(`Applying migrations from ${folder}`);
  await migrate(db, { migrationsFolder: folder });
  console.log('Migrations applied.');
  await pool.end();
}

main().catch(async (error) => {
  console.error('Migration failed:', error);
  await pool.end().catch(() => undefined);
  process.exit(1);
});
