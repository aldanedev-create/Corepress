/**
 * Runs before any test module is imported, so src/config/env.ts sees a test
 * configuration on first load.
 */
process.env.NODE_ENV = 'test';
process.env.DATABASE_URL =
  process.env.TEST_DATABASE_URL ?? 'postgresql://postgres:postgres@localhost:5432/corepress_test';
process.env.JWT_SECRET = 'test-secret-value-that-is-long-enough-123456';
process.env.CLIENT_URL = 'http://localhost:3000';
process.env.ADMIN_URL = 'http://localhost:5173';
process.env.MAX_FILE_SIZE_MB = '4';
delete process.env.PYTHON_SERVICE_URL;
