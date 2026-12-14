import request from 'supertest';
import type { Express } from 'express';
import { app } from '../app';
import { createTestUser, loginAgent } from './helpers';

const api = () => request(app as Express);

async function adminAgent() {
  const admin = await createTestUser('admin');
  return loginAgent(admin.email);
}

describe('posts CRUD', () => {
  it('creates a post with a generated slug and sanitized html', async () => {
    const agent = await adminAgent();

    const res = await agent
      .post('/api/posts')
      .send({
        title: 'Hello   World: A Test',
        content: '<p>Safe</p><script>alert("xss")</script><p onclick="evil()">text</p>',
        status: 'published',
      })
      .expect(201);

    expect(res.body.data.slug).toBe('hello-world-a-test');
    expect(res.body.data.content).not.toContain('<script');
    expect(res.body.data.content).not.toContain('onclick');
    expect(res.body.data.publishedAt).not.toBeNull();
  });

  it('de-duplicates slugs', async () => {
    const agent = await adminAgent();
    const first = await agent
      .post('/api/posts')
      .send({ title: 'Duplicate Slug', content: '<p>one</p>' })
      .expect(201);
    const second = await agent
      .post('/api/posts')
      .send({ title: 'Duplicate Slug', content: '<p>two</p>' })
      .expect(201);

    expect(first.body.data.slug).toBe('duplicate-slug');
    expect(second.body.data.slug).toBe('duplicate-slug-2');
  });

  it('validates the payload', async () => {
    const agent = await adminAgent();
    const res = await agent.post('/api/posts').send({ title: 'no' }).expect(400);
    expect(res.body.errors).toEqual(
      expect.arrayContaining([expect.objectContaining({ field: 'title' })])
    );
  });

  it('rejects a malformed uuid', async () => {
    const agent = await adminAgent();
    await agent.get('/api/posts/not-a-uuid').expect(400);
  });

  it('updates, publishes and deletes a post', async () => {
    const agent = await adminAgent();
    const created = await agent
      .post('/api/posts')
      .send({ title: 'Lifecycle Post', content: '<p>draft</p>' })
      .expect(201);
    const id = created.body.data.id as string;

    const updated = await agent
      .put(`/api/posts/${id}`)
      .send({ title: 'Lifecycle Post (edited)', tags: ['alpha'] })
      .expect(200);
    expect(updated.body.data.title).toBe('Lifecycle Post (edited)');
    expect(updated.body.data.tags).toEqual(['alpha']);

    const published = await agent.patch(`/api/posts/${id}/publish`).expect(200);
    expect(published.body.data.status).toBe('published');

    await agent.delete(`/api/posts/${id}`).expect(200);
    await agent.get(`/api/posts/${id}`).expect(404);
  });

  it('hides drafts from anonymous readers but shows them to editors', async () => {
    const agent = await adminAgent();
    await agent
      .post('/api/posts')
      .send({ title: 'Secret Draft', content: '<p>hidden</p>', status: 'draft' })
      .expect(201);

    const anonymous = await api().get('/api/posts?limit=100').expect(200);
    const titles = anonymous.body.data.data.map((post: { title: string }) => post.title);
    expect(titles).not.toContain('Secret Draft');

    const withSession = await agent.get('/api/posts?limit=100&status=draft').expect(200);
    const draftTitles = withSession.body.data.data.map((post: { title: string }) => post.title);
    expect(draftTitles).toContain('Secret Draft');
  });

  it('paginates', async () => {
    const agent = await adminAgent();
    for (let i = 0; i < 3; i += 1) {
      await agent
        .post('/api/posts')
        .send({ title: `Paged Post ${i}`, content: '<p>body</p>', status: 'published' })
        .expect(201);
    }

    const res = await api().get('/api/posts?limit=2&page=1').expect(200);
    expect(res.body.data.data).toHaveLength(2);
    expect(res.body.data.pagination).toMatchObject({ page: 1, limit: 2, hasNext: true });
  });

  it('searches published posts only', async () => {
    const agent = await adminAgent();
    await agent
      .post('/api/posts')
      .send({ title: 'Findable Article', content: '<p>needle in haystack</p>', status: 'published' })
      .expect(201);
    await agent
      .post('/api/posts')
      .send({ title: 'Hidden Needle', content: '<p>needle in haystack</p>', status: 'draft' })
      .expect(201);

    const res = await api().get('/api/posts/search?q=needle').expect(200);
    const titles = res.body.data.data.map((post: { title: string }) => post.title);
    expect(titles).toContain('Findable Article');
    expect(titles).not.toContain('Hidden Needle');
  });
});
