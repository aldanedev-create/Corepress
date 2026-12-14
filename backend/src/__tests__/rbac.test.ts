import request from 'supertest';
import type { Express } from 'express';
import { app } from '../app';
import { createTestUser, loginAgent } from './helpers';

const api = () => request(app as Express);

const postPayload = {
  title: 'Role check post',
  content: '<p>Body copy that is long enough to be valid.</p>',
  status: 'draft' as const,
};

describe('RBAC', () => {
  it('blocks anonymous writes', async () => {
    await api().post('/api/posts').send(postPayload).expect(401);
  });

  it('blocks a viewer from creating content', async () => {
    const viewer = await createTestUser('viewer');
    const agent = await loginAgent(viewer.email);

    const res = await agent.post('/api/posts').send(postPayload).expect(403);
    expect(res.body.message).toMatch(/requires one of/i);
  });

  it('blocks an author from listing users', async () => {
    const author = await createTestUser('author');
    const agent = await loginAgent(author.email);

    await agent.get('/api/users').expect(403);
  });

  it('allows an author to create a post and lets the hierarchy admit admins', async () => {
    const author = await createTestUser('author');
    const authorAgent = await loginAgent(author.email);
    const created = await authorAgent.post('/api/posts').send(postPayload).expect(201);
    expect(created.body.data.status).toBe('draft');

    const admin = await createTestUser('admin');
    const adminAgent = await loginAgent(admin.email);
    await adminAgent
      .post('/api/posts')
      .send({ ...postPayload, title: 'Admin post' })
      .expect(201);
  });

  it('lets an admin list users but not a viewer', async () => {
    const admin = await createTestUser('admin');
    const adminAgent = await loginAgent(admin.email);
    const res = await adminAgent.get('/api/users').expect(200);
    expect(Array.isArray(res.body.data.users)).toBe(true);

    const viewer = await createTestUser('viewer');
    const viewerAgent = await loginAgent(viewer.email);
    await viewerAgent.get('/api/users').expect(403);
  });

  it('stops an author from deleting somebody else\'s post', async () => {
    const owner = await createTestUser('author');
    const other = await createTestUser('author');

    const ownerAgent = await loginAgent(owner.email);
    const created = await ownerAgent.post('/api/posts').send(postPayload).expect(201);

    const otherAgent = await loginAgent(other.email);
    const res = await otherAgent.delete(`/api/posts/${created.body.data.id}`).expect(403);
    expect(res.body.message).toMatch(/own posts/i);
  });

  it('stops an author from granting super admin', async () => {
    const admin = await createTestUser('admin');
    const adminAgent = await loginAgent(admin.email);

    await adminAgent
      .post('/api/users')
      .send({
        name: 'Escalation Attempt',
        email: 'escalate@test.local',
        password: 'Passw0rdX',
        role: 'super_admin',
      })
      .expect(403);
  });
});
