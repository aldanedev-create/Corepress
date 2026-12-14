import type { Request, Response } from 'express';
import { and, desc, eq, gte, ilike, inArray, lte, ne, or, sql, type SQL } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '../db';
import { categories, posts, users } from '../db/schema';
import { created, ok, paginated } from '../utils/apiResponse';
import { badRequest, forbidden, notFound } from '../utils/errors';
import { serializePost } from '../utils/serialize';
import { readingTimeMinutes, plainTextExcerpt, slugify, uniqueSlug } from '../utils/slug';
import { sanitizeRichText } from '../utils/sanitize';
import { canEditOwnResource, hasRole, type Role } from '../middleware/role';
import { logActivity } from '../services/activity.service';
import type { AuthenticatedRequest } from '../types/express';

export const createPostSchema = z.object({
  title: z.string().min(3).max(200),
  content: z.string().min(1),
  slug: z.string().min(1).max(200).optional(),
  excerpt: z.string().max(500).optional(),
  status: z.enum(['draft', 'published', 'archived']).optional(),
  featuredImage: z.string().url().optional().or(z.literal('')),
  categoryId: z.string().uuid().nullable().optional(),
  tags: z.array(z.string().max(40)).max(20).optional(),
  seoTitle: z.string().max(60).optional(),
  seoDescription: z.string().max(160).optional(),
});

export const updatePostSchema = createPostSchema.partial();

export const listPostsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(10),
  status: z.enum(['draft', 'published', 'archived']).optional(),
  category: z.string().optional(),
  author: z.string().uuid().optional(),
  search: z.string().max(200).optional(),
  tag: z.string().max(40).optional(),
  sortBy: z.enum(['createdAt', 'updatedAt', 'publishedAt', 'title', 'views']).default('createdAt'),
  sortOrder: z.enum(['asc', 'desc']).default('desc'),
  startDate: z.string().datetime().optional(),
  endDate: z.string().datetime().optional(),
});

const selectPost = {
  post: posts,
  author: {
    id: users.id,
    name: users.name,
    email: users.email,
    avatar: users.avatar,
  },
  category: categories,
};

function buildFilters(query: z.infer<typeof listPostsQuerySchema>, viewerRole?: Role): SQL[] {
  const filters: SQL[] = [];

  // Anonymous and low-privilege readers only ever see published content.
  const canSeeDrafts = viewerRole ? hasRole(viewerRole, ['author']) : false;
  if (query.status) {
    if (!canSeeDrafts && query.status !== 'published') {
      filters.push(eq(posts.status, 'published'));
    } else {
      filters.push(eq(posts.status, query.status));
    }
  } else if (!canSeeDrafts) {
    filters.push(eq(posts.status, 'published'));
  }

  if (query.category) {
    filters.push(
      sql`(${categories.slug} = ${query.category} or ${posts.categoryId}::text = ${query.category})`
    );
  }
  if (query.author) filters.push(eq(posts.authorId, query.author));
  if (query.tag) filters.push(sql`${query.tag} = any(${posts.tags})`);
  if (query.search) {
    filters.push(
      or(ilike(posts.title, `%${query.search}%`), ilike(posts.content, `%${query.search}%`))!
    );
  }
  if (query.startDate) filters.push(gte(posts.createdAt, new Date(query.startDate)));
  if (query.endDate) filters.push(lte(posts.createdAt, new Date(query.endDate)));

  return filters;
}

export async function listPosts(req: Request, res: Response): Promise<Response> {
  const query = req.query as unknown as z.infer<typeof listPostsQuerySchema>;
  const filters = buildFilters(query, req.user?.role as Role | undefined);
  const where = filters.length ? and(...filters) : undefined;

  const sortColumn = {
    createdAt: posts.createdAt,
    updatedAt: posts.updatedAt,
    publishedAt: posts.publishedAt,
    title: posts.title,
    views: posts.views,
  }[query.sortBy];

  const rows = await db
    .select(selectPost)
    .from(posts)
    .leftJoin(users, eq(posts.authorId, users.id))
    .leftJoin(categories, eq(posts.categoryId, categories.id))
    .where(where)
    .orderBy(query.sortOrder === 'asc' ? sortColumn : desc(sortColumn))
    .limit(query.limit)
    .offset((query.page - 1) * query.limit);

  const [{ count }] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(posts)
    .leftJoin(categories, eq(posts.categoryId, categories.id))
    .where(where);

  return paginated(
    res,
    rows.map((row) => serializePost(row.post, row.author?.id ? row.author : null, row.category)),
    count,
    query.page,
    query.limit
  );
}

export async function getPost(req: Request, res: Response): Promise<Response> {
  const [row] = await db
    .select(selectPost)
    .from(posts)
    .leftJoin(users, eq(posts.authorId, users.id))
    .leftJoin(categories, eq(posts.categoryId, categories.id))
    .where(eq(posts.id, req.params.id as string))
    .limit(1);

  if (!row) throw notFound('Post not found');
  if (row.post.status !== 'published' && !req.user) throw notFound('Post not found');

  // Fire-and-forget view counter; a failed update must not fail the read.
  void db
    .update(posts)
    .set({ views: sql`${posts.views} + 1` })
    .where(eq(posts.id, row.post.id))
    .catch(() => undefined);

  return ok(res, serializePost(row.post, row.author?.id ? row.author : null, row.category));
}

export async function getPostBySlug(req: Request, res: Response): Promise<Response> {
  const [row] = await db
    .select(selectPost)
    .from(posts)
    .leftJoin(users, eq(posts.authorId, users.id))
    .leftJoin(categories, eq(posts.categoryId, categories.id))
    .where(eq(posts.slug, req.params.slug as string))
    .limit(1);

  if (!row) throw notFound('Post not found');
  if (row.post.status !== 'published' && !req.user) throw notFound('Post not found');

  return ok(res, serializePost(row.post, row.author?.id ? row.author : null, row.category));
}

export async function createPost(req: Request, res: Response): Promise<Response> {
  const authReq = req as AuthenticatedRequest;
  const input = req.body as z.infer<typeof createPostSchema>;

  const content = sanitizeRichText(input.content);
  const slug = await uniqueSlug(
    input.slug ? slugify(input.slug) : slugify(input.title),
    async (candidate) => {
      const [hit] = await db
        .select({ id: posts.id })
        .from(posts)
        .where(eq(posts.slug, candidate))
        .limit(1);
      return Boolean(hit);
    }
  );

  const status = input.status ?? 'draft';

  const [post] = await db
    .insert(posts)
    .values({
      title: input.title,
      slug,
      content,
      excerpt: input.excerpt ?? plainTextExcerpt(content),
      status,
      featuredImage: input.featuredImage || null,
      authorId: authReq.user.id,
      categoryId: input.categoryId ?? null,
      tags: input.tags ?? [],
      seoTitle: input.seoTitle ?? null,
      seoDescription: input.seoDescription ?? null,
      readingTime: readingTimeMinutes(content),
      publishedAt: status === 'published' ? new Date() : null,
    })
    .returning();

  await logActivity({
    userId: authReq.user.id,
    action: 'post.create',
    entityType: 'post',
    entityId: post.id,
    description: `Created post "${post.title}"`,
    ipAddress: req.ip,
  });

  return created(res, serializePost(post), 'Post created');
}

export async function updatePost(req: Request, res: Response): Promise<Response> {
  const authReq = req as AuthenticatedRequest;
  const input = req.body as z.infer<typeof updatePostSchema>;
  const id = req.params.id as string;

  const [existing] = await db.select().from(posts).where(eq(posts.id, id)).limit(1);
  if (!existing) throw notFound('Post not found');

  if (!canEditOwnResource(authReq.user.role as Role, authReq.user.id, existing.authorId)) {
    throw forbidden('You can only edit your own posts');
  }

  const content = input.content !== undefined ? sanitizeRichText(input.content) : existing.content;
  const status = input.status ?? existing.status;

  const [post] = await db
    .update(posts)
    .set({
      ...(input.title !== undefined ? { title: input.title } : {}),
      ...(input.slug !== undefined ? { slug: slugify(input.slug) } : {}),
      ...(input.content !== undefined
        ? { content, readingTime: readingTimeMinutes(content) }
        : {}),
      ...(input.excerpt !== undefined ? { excerpt: input.excerpt } : {}),
      ...(input.featuredImage !== undefined ? { featuredImage: input.featuredImage || null } : {}),
      ...(input.categoryId !== undefined ? { categoryId: input.categoryId } : {}),
      ...(input.tags !== undefined ? { tags: input.tags } : {}),
      ...(input.seoTitle !== undefined ? { seoTitle: input.seoTitle } : {}),
      ...(input.seoDescription !== undefined ? { seoDescription: input.seoDescription } : {}),
      status,
      ...(status === 'published' && !existing.publishedAt
        ? { publishedAt: new Date() }
        : {}),
      updatedAt: new Date(),
    })
    .where(eq(posts.id, id))
    .returning();

  await logActivity({
    userId: authReq.user.id,
    action: 'post.update',
    entityType: 'post',
    entityId: id,
    description: `Updated post "${post.title}"`,
    ipAddress: req.ip,
  });

  return ok(res, serializePost(post), 'Post updated');
}

export async function deletePost(req: Request, res: Response): Promise<Response> {
  const authReq = req as AuthenticatedRequest;
  const id = req.params.id as string;

  const [existing] = await db.select().from(posts).where(eq(posts.id, id)).limit(1);
  if (!existing) throw notFound('Post not found');

  if (!canEditOwnResource(authReq.user.role as Role, authReq.user.id, existing.authorId)) {
    throw forbidden('You can only delete your own posts');
  }

  await db.delete(posts).where(eq(posts.id, id));

  await logActivity({
    userId: authReq.user.id,
    action: 'post.delete',
    entityType: 'post',
    entityId: id,
    description: `Deleted post "${existing.title}"`,
    ipAddress: req.ip,
  });

  return ok(res, { id }, 'Post deleted');
}

export async function togglePublish(req: Request, res: Response): Promise<Response> {
  const authReq = req as AuthenticatedRequest;
  const id = req.params.id as string;

  const [existing] = await db.select().from(posts).where(eq(posts.id, id)).limit(1);
  if (!existing) throw notFound('Post not found');

  const nextStatus = existing.status === 'published' ? 'draft' : 'published';

  const [post] = await db
    .update(posts)
    .set({
      status: nextStatus,
      publishedAt: nextStatus === 'published' ? new Date() : existing.publishedAt,
      updatedAt: new Date(),
    })
    .where(eq(posts.id, id))
    .returning();

  await logActivity({
    userId: authReq.user.id,
    action: 'post.publish',
    entityType: 'post',
    entityId: id,
    description: `Set post "${post.title}" to ${nextStatus}`,
    ipAddress: req.ip,
  });

  return ok(res, serializePost(post), `Post ${nextStatus}`);
}

export async function getRelatedPosts(req: Request, res: Response): Promise<Response> {
  const limit = Math.min(Number(req.query.limit ?? 3), 20);
  const id = req.params.id as string;

  const [post] = await db.select().from(posts).where(eq(posts.id, id)).limit(1);
  if (!post) throw notFound('Post not found');

  const related = await db
    .select(selectPost)
    .from(posts)
    .leftJoin(users, eq(posts.authorId, users.id))
    .leftJoin(categories, eq(posts.categoryId, categories.id))
    .where(
      and(
        ne(posts.id, id),
        eq(posts.status, 'published'),
        post.categoryId ? eq(posts.categoryId, post.categoryId) : sql`true`
      )
    )
    .orderBy(desc(posts.publishedAt))
    .limit(limit);

  return ok(
    res,
    related.map((row) => serializePost(row.post, row.author?.id ? row.author : null, row.category))
  );
}

export async function searchPosts(req: Request, res: Response): Promise<Response> {
  const q = String(req.query.q ?? '').trim();
  if (q.length < 2) throw badRequest('Search query must be at least 2 characters');

  const page = Number(req.query.page ?? 1);
  const limit = Math.min(Number(req.query.limit ?? 20), 50);

  const where = and(
    eq(posts.status, 'published'),
    or(ilike(posts.title, `%${q}%`), ilike(posts.content, `%${q}%`))!
  );

  const rows = await db
    .select(selectPost)
    .from(posts)
    .leftJoin(users, eq(posts.authorId, users.id))
    .leftJoin(categories, eq(posts.categoryId, categories.id))
    .where(where)
    .orderBy(desc(posts.publishedAt))
    .limit(limit)
    .offset((page - 1) * limit);

  const [{ count }] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(posts)
    .where(where);

  return paginated(
    res,
    rows.map((row) => serializePost(row.post, row.author?.id ? row.author : null, row.category)),
    count,
    page,
    limit
  );
}

export async function getPostStats(_req: Request, res: Response): Promise<Response> {
  const [row] = await db
    .select({
      total: sql<number>`count(*)::int`,
      published: sql<number>`count(*) filter (where ${posts.status} = 'published')::int`,
      drafts: sql<number>`count(*) filter (where ${posts.status} = 'draft')::int`,
      archived: sql<number>`count(*) filter (where ${posts.status} = 'archived')::int`,
      views: sql<number>`coalesce(sum(${posts.views}), 0)::int`,
    })
    .from(posts);

  return ok(res, row);
}

export async function bulkDeletePosts(req: Request, res: Response): Promise<Response> {
  const authReq = req as AuthenticatedRequest;
  const { ids } = req.body as { ids: string[] };

  const deleted = await db.delete(posts).where(inArray(posts.id, ids)).returning({ id: posts.id });

  await logActivity({
    userId: authReq.user.id,
    action: 'post.bulk_delete',
    entityType: 'post',
    description: `Deleted ${deleted.length} posts`,
    ipAddress: req.ip,
    metadata: { ids },
  });

  return ok(res, { deleted: deleted.length }, 'Posts deleted');
}
