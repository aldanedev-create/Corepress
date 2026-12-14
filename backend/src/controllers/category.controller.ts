import type { Request, Response } from 'express';
import { asc, eq, sql } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '../db';
import { categories, posts } from '../db/schema';
import { created, ok } from '../utils/apiResponse';
import { badRequest, notFound } from '../utils/errors';
import { serializeCategory } from '../utils/serialize';
import { slugify, uniqueSlug } from '../utils/slug';
import { logActivity } from '../services/activity.service';
import type { AuthenticatedRequest } from '../types/express';


/**
 * Published post counts per category, in one grouped query.
 * A correlated subquery here produced unqualified column references and always
 * returned zero, so the aggregate is computed separately and merged in memory.
 */
async function publishedCounts(): Promise<Map<string, number>> {
  const rows = await db
    .select({ categoryId: posts.categoryId, count: sql<number>`count(*)::int` })
    .from(posts)
    .where(eq(posts.status, 'published'))
    .groupBy(posts.categoryId);

  const map = new Map<string, number>();
  for (const row of rows) {
    if (row.categoryId) map.set(row.categoryId, row.count);
  }
  return map;
}

export const createCategorySchema = z.object({
  name: z.string().min(2).max(50),
  description: z.string().max(500).optional(),
  color: z
    .string()
    .regex(/^#([A-Fa-f0-9]{6}|[A-Fa-f0-9]{3})$/)
    .optional(),
  parentCategory: z.string().uuid().nullable().optional(),
});

export const updateCategorySchema = createCategorySchema.partial();

export async function listCategories(_req: Request, res: Response): Promise<Response> {
  const [rows, counts] = await Promise.all([
    db.select().from(categories).orderBy(asc(categories.name)),
    publishedCounts(),
  ]);

  return ok(res, rows.map((row) => serializeCategory(row, counts.get(row.id) ?? 0)));
}

export async function getCategory(req: Request, res: Response): Promise<Response> {
  const [row] = await db
    .select()
    .from(categories)
    .where(eq(categories.id, req.params.id as string))
    .limit(1);

  if (!row) throw notFound('Category not found');
  const counts = await publishedCounts();
  return ok(res, serializeCategory(row, counts.get(row.id) ?? 0));
}

export async function getCategoryBySlug(req: Request, res: Response): Promise<Response> {
  const [row] = await db
    .select()
    .from(categories)
    .where(eq(categories.slug, req.params.slug as string))
    .limit(1);

  if (!row) throw notFound('Category not found');
  const counts = await publishedCounts();
  return ok(res, serializeCategory(row, counts.get(row.id) ?? 0));
}

interface TreeNode {
  id: string;
  name: string;
  slug: string;
  color: string;
  children: TreeNode[];
}

export async function getCategoryTree(_req: Request, res: Response): Promise<Response> {
  const rows = await db.select().from(categories).orderBy(asc(categories.name));
  const byId = new Map<string, TreeNode>();
  const roots: TreeNode[] = [];

  for (const row of rows) {
    byId.set(row.id, {
      id: row.id,
      name: row.name,
      slug: row.slug,
      color: row.color,
      children: [],
    });
  }

  for (const row of rows) {
    const node = byId.get(row.id)!;
    if (row.parentId && byId.has(row.parentId)) {
      byId.get(row.parentId)!.children.push(node);
    } else {
      roots.push(node);
    }
  }

  return ok(res, roots);
}

export async function createCategory(req: Request, res: Response): Promise<Response> {
  const authReq = req as AuthenticatedRequest;
  const input = req.body as z.infer<typeof createCategorySchema>;

  const slug = await uniqueSlug(slugify(input.name), async (candidate) => {
    const [hit] = await db
      .select({ id: categories.id })
      .from(categories)
      .where(eq(categories.slug, candidate))
      .limit(1);
    return Boolean(hit);
  });

  const [category] = await db
    .insert(categories)
    .values({
      name: input.name,
      slug,
      description: input.description ?? null,
      color: input.color ?? '#2563eb',
      parentId: input.parentCategory ?? null,
    })
    .returning();

  await logActivity({
    userId: authReq.user.id,
    action: 'category.create',
    entityType: 'category',
    entityId: category.id,
    description: `Created category "${category.name}"`,
    ipAddress: req.ip,
  });

  return created(res, serializeCategory(category), 'Category created');
}

export async function updateCategory(req: Request, res: Response): Promise<Response> {
  const authReq = req as AuthenticatedRequest;
  const input = req.body as z.infer<typeof updateCategorySchema>;
  const id = req.params.id as string;

  if (input.parentCategory === id) throw badRequest('A category cannot be its own parent');

  const [existing] = await db.select().from(categories).where(eq(categories.id, id)).limit(1);
  if (!existing) throw notFound('Category not found');

  const [category] = await db
    .update(categories)
    .set({
      ...(input.name !== undefined ? { name: input.name, slug: slugify(input.name) } : {}),
      ...(input.description !== undefined ? { description: input.description } : {}),
      ...(input.color !== undefined ? { color: input.color } : {}),
      ...(input.parentCategory !== undefined ? { parentId: input.parentCategory } : {}),
      updatedAt: new Date(),
    })
    .where(eq(categories.id, id))
    .returning();

  await logActivity({
    userId: authReq.user.id,
    action: 'category.update',
    entityType: 'category',
    entityId: id,
    description: `Updated category "${category.name}"`,
    ipAddress: req.ip,
  });

  return ok(res, serializeCategory(category), 'Category updated');
}

export async function deleteCategory(req: Request, res: Response): Promise<Response> {
  const authReq = req as AuthenticatedRequest;
  const id = req.params.id as string;

  const [existing] = await db.select().from(categories).where(eq(categories.id, id)).limit(1);
  if (!existing) throw notFound('Category not found');

  const [{ count }] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(posts)
    .where(eq(posts.categoryId, id));

  if (count > 0) {
    throw badRequest(`Category still has ${count} post(s). Move them first.`);
  }

  await db.delete(categories).where(eq(categories.id, id));

  await logActivity({
    userId: authReq.user.id,
    action: 'category.delete',
    entityType: 'category',
    entityId: id,
    description: `Deleted category "${existing.name}"`,
    ipAddress: req.ip,
  });

  return ok(res, { id }, 'Category deleted');
}
