import type { NextFunction, Request, Response } from 'express';
import { eq } from 'drizzle-orm';
import { db } from '../db';
import { users } from '../db/schema';
import { env } from '../config/env';
import { verifyToken } from '../utils/token';
import { unauthorized } from '../utils/errors';

function extractToken(req: Request): string | null {
  const cookieToken = (req.cookies as Record<string, string> | undefined)?.[env.cookieName];
  if (cookieToken) return cookieToken;

  const header = req.headers.authorization;
  if (header?.startsWith('Bearer ')) return header.slice(7);

  return null;
}

/**
 * Verifies the JWT (cookie first, Bearer header for scripts/tests) and reloads
 * the user so a revoked account loses access immediately, not at token expiry.
 */
export async function authenticate(
  req: Request,
  _res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const token = extractToken(req);
    if (!token) throw unauthorized('Authentication required');

    let payload;
    try {
      payload = verifyToken(token);
    } catch {
      throw unauthorized('Session expired or invalid');
    }

    const [user] = await db
      .select({
        id: users.id,
        name: users.name,
        email: users.email,
        role: users.role,
        avatar: users.avatar,
        isActive: users.isActive,
      })
      .from(users)
      .where(eq(users.id, payload.sub))
      .limit(1);

    if (!user) throw unauthorized('Account no longer exists');
    if (!user.isActive) throw unauthorized('Account is disabled');

    req.user = user;
    next();
  } catch (error) {
    next(error);
  }
}

/** Attaches the user when a valid session exists, but never blocks. */
export async function optionalAuth(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  const token = extractToken(req);
  if (!token) return next();
  return authenticate(req, res, next);
}
