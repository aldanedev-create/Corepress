import type { Request, Response } from 'express';
import { sql } from 'drizzle-orm';
import { db } from '../db';
import { pingDatabase } from '../db';
import { pages, posts, users, media, categories } from '../db/schema';
import { ok } from '../utils/apiResponse';
import { pythonService } from '../services/python.service';
import { env } from '../config/env';
import { getMediaStorageProvider, isNeonStorageConfigured } from '../config/media-storage';
import { isCloudinaryConfigured } from '../config/cloudinary';

const startedAt = Date.now();

export async function health(_req: Request, res: Response): Promise<Response> {
  const database = await pingDatabase();
  const payload = {
    status: database ? 'ok' : 'degraded',
    uptimeSeconds: Math.round((Date.now() - startedAt) / 1000),
    environment: env.NODE_ENV,
    version: process.env.npm_package_version ?? '1.0.0',
    checks: {
      database,
      pythonService: pythonService.enabled ? 'configured' : 'disabled',
      cloudinary: isCloudinaryConfigured() ? 'configured' : 'disabled',
      objectStorage: isNeonStorageConfigured() ? 'configured' : 'disabled',
      mediaStorage: getMediaStorageProvider(),
    },
    timestamp: new Date().toISOString(),
  };

  return res.status(database ? 200 : 503).json({
    success: database,
    message: database ? 'API healthy' : 'Database unreachable',
    data: payload,
    timestamp: payload.timestamp,
    statusCode: database ? 200 : 503,
  });
}

/** Powers the admin dashboard cards in one round-trip. */
export async function stats(_req: Request, res: Response): Promise<Response> {
  const [postStats] = await db
    .select({
      total: sql<number>`count(*)::int`,
      published: sql<number>`count(*) filter (where ${posts.status} = 'published')::int`,
      drafts: sql<number>`count(*) filter (where ${posts.status} = 'draft')::int`,
      views: sql<number>`coalesce(sum(${posts.views}), 0)::int`,
    })
    .from(posts);

  const [pageStats] = await db
    .select({
      total: sql<number>`count(*)::int`,
      published: sql<number>`count(*) filter (where ${pages.status} = 'published')::int`,
    })
    .from(pages);

  const [mediaStats] = await db
    .select({
      total: sql<number>`count(*)::int`,
      size: sql<number>`coalesce(sum(${media.fileSize}), 0)::bigint`,
    })
    .from(media);

  const [userStats] = await db
    .select({
      total: sql<number>`count(*)::int`,
      active: sql<number>`count(*) filter (where ${users.isActive})::int`,
    })
    .from(users);

  const [categoryStats] = await db
    .select({ total: sql<number>`count(*)::int` })
    .from(categories);

  return ok(res, {
    posts: postStats,
    pages: pageStats,
    media: { total: mediaStats.total, size: Number(mediaStats.size) },
    users: userStats,
    categories: categoryStats,
    views: { total: postStats.views, today: 0, change: 0 },
  });
}
