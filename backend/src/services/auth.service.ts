import bcrypt from 'bcryptjs';
import { eq } from 'drizzle-orm';
import { db } from '../db';
import { users, type UserRow } from '../db/schema';
import { conflict, unauthorized } from '../utils/errors';

const SALT_ROUNDS = 12;

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, SALT_ROUNDS);
}

export async function verifyPassword(password: string, hash: string): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

export async function findByEmail(email: string): Promise<UserRow | undefined> {
  const [user] = await db
    .select()
    .from(users)
    .where(eq(users.email, email.toLowerCase()))
    .limit(1);
  return user;
}

export interface CreateUserInput {
  name: string;
  email: string;
  password: string;
  role?: UserRow['role'];
}

export async function createUser(input: CreateUserInput): Promise<UserRow> {
  const email = input.email.toLowerCase();
  const existing = await findByEmail(email);
  if (existing) throw conflict('A user with that email already exists');

  const [user] = await db
    .insert(users)
    .values({
      name: input.name,
      email,
      passwordHash: await hashPassword(input.password),
      role: input.role ?? 'author',
    })
    .returning();

  return user;
}

export async function authenticateCredentials(
  email: string,
  password: string
): Promise<UserRow> {
  const user = await findByEmail(email);
  // Same message for unknown email and wrong password: no account enumeration.
  if (!user) throw unauthorized('Invalid email or password');
  if (!user.isActive) throw unauthorized('Account is disabled');

  const valid = await verifyPassword(password, user.passwordHash);
  if (!valid) throw unauthorized('Invalid email or password');

  await db.update(users).set({ lastLoginAt: new Date() }).where(eq(users.id, user.id));
  return user;
}

export async function changePassword(
  userId: string,
  currentPassword: string,
  newPassword: string
): Promise<void> {
  const [user] = await db.select().from(users).where(eq(users.id, userId)).limit(1);
  if (!user) throw unauthorized();

  const valid = await verifyPassword(currentPassword, user.passwordHash);
  if (!valid) throw unauthorized('Current password is incorrect');

  await db
    .update(users)
    .set({ passwordHash: await hashPassword(newPassword), updatedAt: new Date() })
    .where(eq(users.id, userId));
}
