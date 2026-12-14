import jwt, { type SignOptions } from 'jsonwebtoken';
import type { CookieOptions, Response } from 'express';
import { env } from '../config/env';

export interface JwtPayload {
  sub: string;
  role: string;
  email: string;
}

export function signToken(payload: JwtPayload): string {
  return jwt.sign(payload, env.JWT_SECRET, {
    expiresIn: env.JWT_EXPIRES_IN,
  } as SignOptions);
}

export function verifyToken(token: string): JwtPayload {
  return jwt.verify(token, env.JWT_SECRET) as JwtPayload;
}

/**
 * httpOnly cookie options.
 * - production: the admin app and the API live on different *.vercel.app
 *   subdomains, which browsers treat as cross-site, so SameSite must be "none"
 *   and Secure must be on. That combination requires the CSRF origin check in
 *   middleware/csrf.ts, which is applied to every mutating request.
 * - development: http on localhost, so "lax" and no Secure flag.
 */
export function cookieOptions(): CookieOptions {
  return {
    httpOnly: true,
    secure: env.isProduction,
    sameSite: env.isProduction ? 'none' : 'lax',
    domain: env.COOKIE_DOMAIN || undefined,
    path: '/',
    maxAge: 7 * 24 * 60 * 60 * 1000,
  };
}

export function setAuthCookie(res: Response, token: string): void {
  res.cookie(env.cookieName, token, cookieOptions());
}

export function clearAuthCookie(res: Response): void {
  res.clearCookie(env.cookieName, { ...cookieOptions(), maxAge: undefined });
}
