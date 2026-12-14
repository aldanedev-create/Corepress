import type { Request, Response } from 'express';
import { eq } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '../db';
import { users } from '../db/schema';
import { ok, created } from '../utils/apiResponse';
import { notFound } from '../utils/errors';
import { serializeUser } from '../utils/serialize';
import { setAuthCookie, clearAuthCookie, signToken } from '../utils/token';
import {
  authenticateCredentials,
  changePassword,
  createUser,
} from '../services/auth.service';
import { logActivity } from '../services/activity.service';
import type { AuthenticatedRequest } from '../types/express';

export const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1, 'Password is required'),
});

export const registerSchema = z.object({
  name: z.string().min(2).max(100),
  email: z.string().email(),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters')
    .regex(/[a-z]/, 'Must contain a lowercase letter')
    .regex(/[A-Z]/, 'Must contain an uppercase letter')
    .regex(/\d/, 'Must contain a number'),
  role: z.enum(['super_admin', 'admin', 'editor', 'author', 'viewer']).optional(),
});

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1),
  newPassword: z
    .string()
    .min(8)
    .regex(/[a-z]/)
    .regex(/[A-Z]/)
    .regex(/\d/),
});

export const updateProfileSchema = z.object({
  name: z.string().min(2).max(100).optional(),
  avatar: z.string().url().optional().or(z.literal('')),
  bio: z.string().max(500).optional(),
});

export async function login(req: Request, res: Response): Promise<Response> {
  const { email, password } = req.body as z.infer<typeof loginSchema>;
  const user = await authenticateCredentials(email, password);

  const token = signToken({ sub: user.id, role: user.role, email: user.email });
  setAuthCookie(res, token);

  await logActivity({
    userId: user.id,
    action: 'auth.login',
    entityType: 'user',
    entityId: user.id,
    description: `${user.email} signed in`,
    ipAddress: req.ip,
    userAgent: req.get('user-agent'),
  });

  return ok(res, { user: serializeUser(user, true) }, 'Signed in');
}

export async function register(req: Request, res: Response): Promise<Response> {
  const input = req.body as z.infer<typeof registerSchema>;
  const user = await createUser(input);

  await logActivity({
    userId: req.user?.id ?? null,
    action: 'auth.register',
    entityType: 'user',
    entityId: user.id,
    description: `Created user ${user.email} with role ${user.role}`,
    ipAddress: req.ip,
  });

  return created(res, serializeUser(user, true), 'User created');
}

export async function logout(req: Request, res: Response): Promise<Response> {
  clearAuthCookie(res);
  if (req.user) {
    await logActivity({
      userId: req.user.id,
      action: 'auth.logout',
      entityType: 'user',
      entityId: req.user.id,
      description: `${req.user.email} signed out`,
      ipAddress: req.ip,
    });
  }
  return ok(res, null, 'Signed out');
}

export async function getMe(req: Request, res: Response): Promise<Response> {
  const authReq = req as AuthenticatedRequest;
  const [user] = await db.select().from(users).where(eq(users.id, authReq.user.id)).limit(1);
  if (!user) throw notFound('User not found');
  return ok(res, serializeUser(user, true));
}

export async function updateProfile(req: Request, res: Response): Promise<Response> {
  const authReq = req as AuthenticatedRequest;
  const patch = req.body as z.infer<typeof updateProfileSchema>;

  const [user] = await db
    .update(users)
    .set({
      ...(patch.name ? { name: patch.name } : {}),
      ...(patch.avatar !== undefined ? { avatar: patch.avatar || null } : {}),
      ...(patch.bio !== undefined ? { bio: patch.bio } : {}),
      updatedAt: new Date(),
    })
    .where(eq(users.id, authReq.user.id))
    .returning();

  if (!user) throw notFound('User not found');
  return ok(res, serializeUser(user, true), 'Profile updated');
}

export async function updatePassword(req: Request, res: Response): Promise<Response> {
  const authReq = req as AuthenticatedRequest;
  const { currentPassword, newPassword } = req.body as z.infer<typeof changePasswordSchema>;

  await changePassword(authReq.user.id, currentPassword, newPassword);

  // Rotate the session so a stolen old cookie stops working.
  const token = signToken({
    sub: authReq.user.id,
    role: authReq.user.role,
    email: authReq.user.email,
  });
  setAuthCookie(res, token);

  await logActivity({
    userId: authReq.user.id,
    action: 'auth.change_password',
    entityType: 'user',
    entityId: authReq.user.id,
    ipAddress: req.ip,
  });

  return ok(res, null, 'Password updated');
}
