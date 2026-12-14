import request from 'supertest';
import type { Express } from 'express';
import { randomUUID } from 'node:crypto';
import { eq } from 'drizzle-orm';
import { db } from '../db';
import { users, type UserRow } from '../db/schema';
import { hashPassword } from '../services/auth.service';
import { app } from '../app';

export const TEST_PASSWORD = 'TestPass123!';

export async function createTestUser(
  role: UserRow['role'] = 'admin',
  overrides: Partial<{ email: string; name: string; isActive: boolean }> = {}
): Promise<UserRow> {
  // Unique per call across suites: Jest gives each file a fresh module registry,
  // so a module-level counter would collide in the shared test database.
  const email = overrides.email ?? `${role}.${randomUUID()}@test.local`;

  const [user] = await db
    .insert(users)
    .values({
      name: overrides.name ?? `${role} user`,
      email,
      passwordHash: await hashPassword(TEST_PASSWORD),
      role,
      isActive: overrides.isActive ?? true,
    })
    .returning();

  return user;
}

/** Logs in and returns a supertest agent that keeps the session cookie. */
export async function loginAgent(email: string, password = TEST_PASSWORD) {
  const agent = request.agent(app as Express);
  await agent.post('/api/auth/login').send({ email, password }).expect(200);
  return agent;
}

export async function getUserIdByEmail(email: string): Promise<string | undefined> {
  const [row] = await db.select().from(users).where(eq(users.email, email)).limit(1);
  return row?.id;
}

export { app, db, users };
