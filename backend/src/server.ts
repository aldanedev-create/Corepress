import { app } from './app';
import { env } from './config/env';
import { pool } from './db';

/**
 * Local development entrypoint only.
 * On Vercel the app is served by api/index.ts, which never calls listen()
 * and registers no process signal handlers.
 */
const server = app.listen(env.PORT, () => {
  console.log(`CorePress API listening on http://localhost:${env.PORT} (${env.NODE_ENV})`);
  console.log(`Health: http://localhost:${env.PORT}/api/health`);
});

async function shutdown(signal: string): Promise<void> {
  console.log(`\n${signal} received, shutting down…`);
  server.close(async () => {
    await pool.end().catch(() => undefined);
    process.exit(0);
  });
  // Do not hang forever on a stuck connection.
  setTimeout(() => process.exit(1), 10_000).unref();
}

process.on('SIGINT', () => void shutdown('SIGINT'));
process.on('SIGTERM', () => void shutdown('SIGTERM'));
