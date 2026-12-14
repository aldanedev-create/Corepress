import type { NextFunction, Request, Response } from 'express';
import { forbidden, unauthorized } from '../utils/errors';

export type Role = 'super_admin' | 'admin' | 'editor' | 'author' | 'viewer';

/**
 * super_admin implicitly satisfies every check, so route definitions only list
 * the lowest role that should be allowed.
 */
export const ROLE_WEIGHT: Record<Role, number> = {
  super_admin: 50,
  admin: 40,
  editor: 30,
  author: 20,
  viewer: 10,
};

/**
 * Roles form a hierarchy (super_admin > admin > editor > author > viewer).
 * A route that requires "author" therefore also admits editors and admins,
 * which is what every call site actually means.
 */
export function hasRole(userRole: Role, allowed: Role[]): boolean {
  if (!userRole) return false;
  const requiredWeight = Math.min(...allowed.map((role) => ROLE_WEIGHT[role]));
  return ROLE_WEIGHT[userRole] >= requiredWeight;
}

export function authorize(allowed: Role[]) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.user) return next(unauthorized());
    if (!hasRole(req.user.role as Role, allowed)) {
      return next(forbidden(`Requires one of: ${allowed.join(', ')}`));
    }
    return next();
  };
}

/** Owners (authors) may edit their own content; editors and above may edit anything. */
export function canEditOwnResource(userRole: Role, userId: string, ownerId: string | null): boolean {
  if (hasRole(userRole, ['admin', 'editor'])) return true;
  return userRole === 'author' && ownerId === userId;
}
