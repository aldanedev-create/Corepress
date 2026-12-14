import request from 'supertest';
import type { Express } from 'express';
import { app } from '../app';
import { createTestUser, loginAgent, TEST_PASSWORD } from './helpers';

const api = () => request(app as Express);

describe('auth', () => {
  it('rejects a login with a wrong password', async () => {
    const user = await createTestUser('editor');
    const res = await api()
      .post('/api/auth/login')
      .send({ email: user.email, password: 'WrongPassword1' })
      .expect(401);

    expect(res.body.success).toBe(false);
    expect(res.body.message).toMatch(/invalid email or password/i);
  });

  it('rejects an unknown email with the same message (no account enumeration)', async () => {
    const res = await api()
      .post('/api/auth/login')
      .send({ email: 'nobody@test.local', password: 'Whatever123' })
      .expect(401);

    expect(res.body.message).toMatch(/invalid email or password/i);
  });

  it('rejects an inactive account', async () => {
    const user = await createTestUser('editor', { isActive: false });
    await api()
      .post('/api/auth/login')
      .send({ email: user.email, password: TEST_PASSWORD })
      .expect(401);
  });

  it('sets an httpOnly, SameSite cookie and never returns the token in the body', async () => {
    const user = await createTestUser('admin');
    const res = await api()
      .post('/api/auth/login')
      .send({ email: user.email, password: TEST_PASSWORD })
      .expect(200);

    const setCookie = res.headers['set-cookie'] as unknown as string[];
    const cookie = setCookie.find((value) => value.startsWith('corepress_token='));

    expect(cookie).toBeDefined();
    expect(cookie).toMatch(/HttpOnly/i);
    expect(cookie).toMatch(/SameSite=Lax/i);
    expect(JSON.stringify(res.body)).not.toContain('eyJ'); // no JWT in the payload
    expect(res.body.data.user.email).toBe(user.email);
  });

  it('returns the current user for a valid session', async () => {
    const user = await createTestUser('author');
    const agent = await loginAgent(user.email);

    const res = await agent.get('/api/auth/me').expect(200);
    expect(res.body.data.id).toBe(user.id);
    expect(res.body.data.role).toBe('author');
  });

  it('returns 401 without a session', async () => {
    await api().get('/api/auth/me').expect(401);
  });

  it('clears the cookie on logout', async () => {
    const user = await createTestUser('editor');
    const agent = await loginAgent(user.email);

    const res = await agent.post('/api/auth/logout').expect(200);
    const cookie = (res.headers['set-cookie'] as unknown as string[])[0];
    expect(cookie).toMatch(/corepress_token=;/);

    await agent.get('/api/auth/me').expect(401);
  });

  it('validates the login payload', async () => {
    const res = await api().post('/api/auth/login').send({ email: 'not-an-email' }).expect(400);
    expect(res.body.success).toBe(false);
    expect(res.body.errors).toEqual(
      expect.arrayContaining([expect.objectContaining({ field: 'email' })])
    );
  });

  it('refuses self-service registration without a session', async () => {
    await api()
      .post('/api/auth/register')
      .send({ name: 'Mallory', email: 'mallory@test.local', password: 'Passw0rdX' })
      .expect(401);
  });
});
