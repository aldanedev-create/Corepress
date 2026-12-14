import type { Request, Response } from 'express';
import { desc, eq, ilike, or, sql } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '../db';
import { users } from '../db/schema';
import { created, ok } from '../utils/apiResponse';
import { badRequest, forbidden, notFound } from '../utils/errors';
import { serializeUser } from '../utils/serialize';
import { createUser } from '../services/auth.service';
import { logActivity } from '../services/activity.service';
import type { AuthenticatedRequest } from '../types/express';

export const createUserSchema = z.object({
  name: z.string().min(2).max(100),
  email: z.string().email(),
  password: z.string().min(8).max(128),
  role: z.enum(['super_admin', 'admin', 'editor', 'author', 'viewer']).default('author'),
});

export const updateUserSchema = z.object({
  name: z.string().min(2).max(100).optional(),
  role: z.enum(['super_admin', 'admin', 'editor', 'author', 'viewer']).optional(),
  isActive: z.boolean().optional(),
});

export async function listUsers(req: Request, res: Response): Promise<Response> {
  const page = Number(req.query.page ?? 1);
  const limit = Math.min(Number(req.query.limit ?? 50), 100);
  const search = typeof req.query.search === 'string' ? req.query.search : undefined;

  const where = search
    ? or(ilike(users.name, `%${search}%`), ilike(users.email, `%${search}%`))
    : undefined;

  const rows = await db
    .select()
    .from(users)
    .where(where)
    .orderBy(desc(users.createdAt))
    .limit(limit)
    .offset((page - 1) * limit);

  const [{ count }] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(users)
    .where(where);

  return ok(res, {
    users: rows.map((row) => serializeUser(row, true)),
    pagination: { page, limit, total: count, totalPages: Math.ceil(count / limit) },
  });
}

export async function getUser(req: Request, res: Response): Promise<Response> {
  const [user] = await db
    .select()
    .from(users)
    .where(eq(users.id, req.params.id as string))
    .limit(1);
  if (!user) throw notFound('User not found');
  return ok(res, serializeUser(user, true));
}

export async function createUserHandler(req: Request, res: Response): Promise<Response> {
  const authReq = req as AuthenticatedRequest;
  const input = req.body as z.infer<typeof createUserSchema>;

  // Only a super_admin can mint another super_admin.
  if (input.role === 'super_admin' && authReq.user.role !== 'super_admin') {
    throw forbidden('Only a super admin can create super admins');
  }

  const user = await createUser(input);

  await logActivity({
    userId: authReq.user.id,
    action: 'user.create',
    entityType: 'user',
    entityId: user.id,
    description: `Created ${user.email} as ${user.role}`,
    ipAddress: req.ip,
  });

  return created(res, serializeUser(user, true), 'User created');
}

export async function updateUser(req: Request, res: Response): Promise<Response> {
  const authReq = req as AuthenticatedRequest;
  const input = req.body as z.infer<typeof updateUserSchema>;
  const id = req.params.id as string;

  if (id === authReq.user.id && input.isActive === false) {
    throw badRequest('You cannot deactivate your own account');
  }
  if (input.role === 'super_admin' && authReq.user.role !== 'super_admin') {
    throw forbidden('Only a super admin can grant super admin');
  }

  const [user] = await db
    .update(users)
    .set({
      ...(input.name !== undefined ? { name: input.name } : {}),
      ...(input.role !== undefined ? { role: input.role } : {}),
      ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
      updatedAt: new Date(),
    })
    .where(eq(users.id, id))
    .returning();

  if (!user) throw notFound('User not found');

  await logActivity({
    userId: authReq.user.id,
    action: 'user.update',
    entityType: 'user',
    entityId: id,
    description: `Updated ${user.email}`,
    ipAddress: req.ip,
  });

  return ok(res, serializeUser(user, true), 'User updated');
}

export async function deleteUser(req: Request, res: Response): Promise<Response> {
  const authReq = req as AuthenticatedRequest;
  const id = req.params.id as string;

  if (id === authReq.user.id) throw badRequest('You cannot delete your own account');

  const [user] = await db.select().from(users).where(eq(users.id, id)).limit(1);
  if (!user) throw notFound('User not found');

  // Posts are owned by users; deleting the author would orphan content, so we
  // deactivate instead and tell the caller.
  await db.update(users).set({ isActive: false, updatedAt: new Date() }).where(eq(users.id, id));

  await logActivity({
    userId: authReq.user.id,
    action: 'user.deactivate',
    entityType: 'user',
    entityId: id,
    description: `Deactivated ${user.email}`,
    ipAddress: req.ip,
  });

  return ok(res, { id }, 'User deactivated');
}
