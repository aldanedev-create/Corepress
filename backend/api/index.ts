import { app } from '../src/app';

/**
 * Vercel serverless entrypoint.
 * No app.listen(), no process signal handlers: the platform owns the lifecycle.
 * The Postgres pool is cached on globalThis in src/db/index.ts so warm
 * invocations reuse a single connection instead of opening one per request.
 */
export default app;
