import type { NextFunction, Request, Response } from 'express';
import rateLimit from 'express-rate-limit';
import { env } from '../config/env';
import { fail } from '../utils/apiResponse';

const skip = () => env.isTest;

/** Broad limiter for the whole API. */
export const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 300,
  standardHeaders: true,
  legacyHeaders: false,
  skip,
  handler: (_req, res) => fail(res, 'Too many requests, slow down.', 429),
});

/** Login/registration: tight, per IP + email, to make credential stuffing useless. */
export const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  skipSuccessfulRequests: true,
  skip,
  keyGenerator: (req: Request) => {
    const email = typeof req.body?.email === 'string' ? req.body.email.toLowerCase() : '';
    return `${req.ip ?? 'unknown'}:${email}`;
  },
  handler: (_req, res) =>
    fail(res, 'Too many login attempts. Try again in 15 minutes.', 429),
});

/** Uploads are expensive; keep them rare. */
export const uploadLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  max: 60,
  standardHeaders: true,
  legacyHeaders: false,
  skip,
  handler: (_req, res) => fail(res, 'Upload limit reached. Try again later.', 429),
});

/**
 * One allowlist for CORS and CSRF, so the two can never disagree.
 * Outside production, loopback variants are accepted because the browser may
 * use 127.0.0.1 while CLIENT_URL/ADMIN_URL say localhost.
 */
export function isAllowedOrigin(origin: string): boolean {
  if (env.corsOrigins.includes(origin)) return true;
  if (!env.isProduction && /^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(origin)) return true;
  return false;
}

/**
 * CSRF defence for cookie auth.
 * With SameSite=None (required cross-site on *.vercel.app) the cookie is sent
 * on cross-site POSTs, so we verify the Origin header against the allowlist.
 * Requests without an Origin (curl, server-to-server) still need the cookie,
 * which a third-party page cannot read or set.
 */
export function csrfOriginCheck(req: Request, res: Response, next: NextFunction): void {
  const mutating = ['POST', 'PUT', 'PATCH', 'DELETE'];
  if (!mutating.includes(req.method)) return next();

  const origin = req.headers.origin;
  if (!origin) return next();

  if (!isAllowedOrigin(origin)) {
    fail(res, 'Request blocked: origin not allowed', 403);
    return;
  }
  return next();
}
