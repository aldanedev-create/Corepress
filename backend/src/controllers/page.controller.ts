import type { Request, Response } from 'express';
import { and, desc, eq, sql } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '../db';
import { pages, users } from '../db/schema';
import { created, ok } from '../utils/apiResponse';
import { badRequest, forbidden, notFound } from '../utils/errors';
import { serializePage } from '../utils/serialize';
import { sanitizeRichText } from '../utils/sanitize';
import { slugify, uniqueSlug } from '../utils/slug';
import { canEditOwnResource, hasRole, type Role } from '../middleware/role';
import { logActivity } from '../services/activity.service';
import type { AuthenticatedRequest } from '../types/express';

export const createPageSchema = z.object({
  title: z.string().min(3).max(200),
  content: z.string().min(1),
  slug: z.string().min(1).max(200).optional(),
  status: z.enum(['draft', 'published']).optional(),
  template: z.enum(['default', 'full-width', 'landing', 'contact']).optional(),
  seoTitle: z.string().max(60).optional(),
  seoDescription: z.string().max(160).optional(),
  isHomepage: z.boolean().optional(),
});

export const updatePageSchema = createPageSchema.partial();

const selectPage = {
  page: pages,
  author: { id: users.id, name: users.name, email: users.email, avatar: users.avatar },
};

export async function listPages(req: Request, res: Response): Promise<Response> {
  const canSeeDrafts = req.user ? hasRole(req.user.role as Role, ['author']) : false;
  const status = String(req.query.status ?? '');

  if (status && !canSeeDrafts && status !== 'published') {
    throw forbidden('Only published pages are public');
  }

  const where = status
    ? eq(pages.status, status as 'draft' | 'published')
    : canSeeDrafts
      ? undefined
      : eq(pages.status, 'published');

  const rows = await db
    .select(selectPage)
    .from(pages)
    .leftJoin(users, eq(pages.authorId, users.id))
    .where(where)
    .orderBy(desc(pages.updatedAt));

  return ok(res, rows.map((row) => serializePage(row.page, row.author?.id ? row.author : null)));
}

export async function getPage(req: Request, res: Response): Promise<Response> {
  const [row] = await db
    .select(selectPage)
    .from(pages)
    .leftJoin(users, eq(pages.authorId, users.id))
    .where(eq(pages.id, req.params.id as string))
    .limit(1);

  if (!row) throw notFound('Page not found');
  if (row.page.status !== 'published' && !req.user) throw notFound('Page not found');

  return ok(res, serializePage(row.page, row.author?.id ? row.author : null));
}

export async function getPageBySlug(req: Request, res: Response): Promise<Response> {
  const [row] = await db
    .select(selectPage)
    .from(pages)
    .leftJoin(users, eq(pages.authorId, users.id))
    .where(eq(pages.slug, req.params.slug as string))
    .limit(1);

  if (!row) throw notFound('Page not found');
  if (row.page.status !== 'published' && !req.user) throw notFound('Page not found');

  return ok(res, serializePage(row.page, row.author?.id ? row.author : null));
}

export async function createPage(req: Request, res: Response): Promise<Response> {
  const authReq = req as AuthenticatedRequest;
  const input = req.body as z.infer<typeof createPageSchema>;

  const content = sanitizeRichText(input.content);
  const slug = await uniqueSlug(
    input.slug ? slugify(input.slug) : slugify(input.title),
    async (candidate) => {
      const [hit] = await db
        .select({ id: pages.id })
        .from(pages)
        .where(eq(pages.slug, candidate))
        .limit(1);
      return Boolean(hit);
    }
  );

  if (input.isHomepage) {
    await db.update(pages).set({ isHomepage: false }).where(eq(pages.isHomepage, true));
  }

  const [page] = await db
    .insert(pages)
    .values({
      title: input.title,
      slug,
      content,
      status: input.status ?? 'draft',
      template: input.template ?? 'default',
      seoTitle: input.seoTitle ?? null,
      seoDescription: input.seoDescription ?? null,
      isHomepage: input.isHomepage ?? false,
      authorId: authReq.user.id,
    })
    .returning();

  await logActivity({
    userId: authReq.user.id,
    action: 'page.create',
    entityType: 'page',
    entityId: page.id,
    description: `Created page "${page.title}"`,
    ipAddress: req.ip,
  });

  return created(res, serializePage(page), 'Page created');
}

export async function updatePage(req: Request, res: Response): Promise<Response> {
  const authReq = req as AuthenticatedRequest;
  const input = req.body as z.infer<typeof updatePageSchema>;
  const id = req.params.id as string;

  const [existing] = await db.select().from(pages).where(eq(pages.id, id)).limit(1);
  if (!existing) throw notFound('Page not found');

  if (!canEditOwnResource(authReq.user.role as Role, authReq.user.id, existing.authorId)) {
    throw forbidden('You can only edit your own pages');
  }

  if (input.isHomepage) {
    await db
      .update(pages)
      .set({ isHomepage: false })
      .where(and(eq(pages.isHomepage, true), sql`${pages.id} <> ${id}`));
  }

  const [page] = await db
    .update(pages)
    .set({
      ...(input.title !== undefined ? { title: input.title } : {}),
      ...(input.slug !== undefined ? { slug: slugify(input.slug) } : {}),
      ...(input.content !== undefined ? { content: sanitizeRichText(input.content) } : {}),
      ...(input.status !== undefined ? { status: input.status } : {}),
      ...(input.template !== undefined ? { template: input.template } : {}),
      ...(input.seoTitle !== undefined ? { seoTitle: input.seoTitle } : {}),
      ...(input.seoDescription !== undefined ? { seoDescription: input.seoDescription } : {}),
      ...(input.isHomepage !== undefined ? { isHomepage: input.isHomepage } : {}),
      updatedAt: new Date(),
    })
    .where(eq(pages.id, id))
    .returning();

  await logActivity({
    userId: authReq.user.id,
    action: 'page.update',
    entityType: 'page',
    entityId: id,
    description: `Updated page "${page.title}"`,
    ipAddress: req.ip,
  });

  return ok(res, serializePage(page), 'Page updated');
}

export async function deletePage(req: Request, res: Response): Promise<Response> {
  const authReq = req as AuthenticatedRequest;
  const id = req.params.id as string;

  const [existing] = await db.select().from(pages).where(eq(pages.id, id)).limit(1);
  if (!existing) throw notFound('Page not found');
  if (existing.isHomepage) throw badRequest('Unset the homepage flag before deleting this page');

  await db.delete(pages).where(eq(pages.id, id));

  await logActivity({
    userId: authReq.user.id,
    action: 'page.delete',
    entityType: 'page',
    entityId: id,
    description: `Deleted page "${existing.title}"`,
    ipAddress: req.ip,
  });

  return ok(res, { id }, 'Page deleted');
}
