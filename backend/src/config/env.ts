import 'dotenv/config';
import { z } from 'zod';

/**
 * Every value the API depends on is parsed here, once, at startup.
 * Failures are fatal in production: a misconfigured deploy should never
 * boot with a fallback JWT secret.
 */
const isProduction = process.env.NODE_ENV === 'production';

const schema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(5000),

  DATABASE_URL: z.string().min(1, 'DATABASE_URL is required (Neon pooled connection string)'),

  JWT_SECRET: z.string().min(1, 'JWT_SECRET is required'),
  JWT_EXPIRES_IN: z.string().default('7d'),
  COOKIE_DOMAIN: z.string().optional(),

  CLIENT_URL: z.string().url().default('http://localhost:3000'),
  ADMIN_URL: z.string().url().default('http://localhost:5173'),

  CLOUDINARY_CLOUD_NAME: z.string().optional(),
  CLOUDINARY_API_KEY: z.string().optional(),
  CLOUDINARY_API_SECRET: z.string().optional(),
  CLOUDINARY_FOLDER: z.string().default('corepress'),

  MAX_FILE_SIZE_MB: z.coerce.number().positive().max(4.5).default(4),

  PYTHON_SERVICE_URL: z.string().url().optional().or(z.literal('')),

  SEED_ADMIN_EMAIL: z.string().email().default('admin@corepress.dev'),
  SEED_ADMIN_PASSWORD: z.string().optional(),
  SEED_DEMO_EMAIL: z.string().email().default('demo@corepress.dev'),
  SEED_DEMO_PASSWORD: z.string().optional(),
});

const parsed = schema.safeParse(process.env);

if (!parsed.success) {
  const issues = parsed.error.issues.map((i) => `  - ${i.path.join('.')}: ${i.message}`);
  console.error(`Invalid environment configuration:\n${issues.join('\n')}`);
  throw new Error('Invalid environment configuration');
}

const raw = parsed.data;

if (isProduction) {
  if (raw.JWT_SECRET.length < 32) {
    throw new Error('JWT_SECRET must be at least 32 characters in production');
  }
  if (raw.JWT_SECRET === 'replace-with-a-long-random-string') {
    throw new Error('JWT_SECRET still has its example value; refusing to start in production');
  }
}

export const env = {
  ...raw,
  isProduction,
  isTest: raw.NODE_ENV === 'test',
  pythonServiceUrl: raw.PYTHON_SERVICE_URL || null,
  corsOrigins: [raw.CLIENT_URL, raw.ADMIN_URL].filter(Boolean),
  cookieName: 'corepress_token',
};

export type Env = typeof env;
