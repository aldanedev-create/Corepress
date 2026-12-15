import type { Request, Response } from 'express';
import { desc, eq, ilike, inArray, sql } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '../db';
import { media, users } from '../db/schema';
import { created, ok, paginated } from '../utils/apiResponse';
import { badRequest, notFound } from '../utils/errors';
import { serializeMedia } from '../utils/serialize';
import { uploadBuffer } from '../config/cloudinary';
import {
  deleteStoredAsset,
  getMediaStorageProvider,
  uploadToNeonStorage,
} from '../config/media-storage';
import { MAX_UPLOAD_BYTES } from '../middleware/upload';
import { logActivity } from '../services/activity.service';
import type { AuthenticatedRequest } from '../types/express';

export const updateMediaSchema = z.object({
  fileName: z.string().max(255).optional(),
  altText: z.string().max(200).optional(),
});

export const listMediaQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  fileType: z.string().max(50).optional(),
  search: z.string().max(100).optional(),
});

const selectMedia = {
  item: media,
  uploadedBy: { id: users.id, name: users.name, email: users.email, avatar: users.avatar },
};

export async function listMedia(req: Request, res: Response): Promise<Response> {
  const query = req.query as unknown as z.infer<typeof listMediaQuerySchema>;

  const filters = [
    query.fileType ? ilike(media.mimeType, `${query.fileType}%`) : undefined,
    query.search ? ilike(media.fileName, `%${query.search}%`) : undefined,
  ].filter(Boolean);

  const where = filters.length ? sql.join(filters as never[], sql` and `) : undefined;

  const rows = await db
    .select(selectMedia)
    .from(media)
    .leftJoin(users, eq(media.uploadedById, users.id))
    .where(where)
    .orderBy(desc(media.createdAt))
    .limit(query.limit)
    .offset((query.page - 1) * query.limit);

  const [{ count }] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(media)
    .where(where);

  return paginated(
    res,
    rows.map((row) => serializeMedia(row.item, row.uploadedBy?.id ? row.uploadedBy : null)),
    count,
    query.page,
    query.limit
  );
}

export async function getMedia(req: Request, res: Response): Promise<Response> {
  const [row] = await db
    .select(selectMedia)
    .from(media)
    .leftJoin(users, eq(media.uploadedById, users.id))
    .where(eq(media.id, req.params.id as string))
    .limit(1);

  if (!row) throw notFound('Media not found');
  return ok(res, serializeMedia(row.item, row.uploadedBy?.id ? row.uploadedBy : null));
}

export async function uploadMedia(req: Request, res: Response): Promise<Response> {
  const authReq = req as AuthenticatedRequest;
  const storageProvider = getMediaStorageProvider();

  if (storageProvider === 'disabled') {
    throw badRequest(
      'No media storage is configured. Set Cloudinary credentials or Neon Object Storage AWS_* variables.'
    );
  }

  const file = req.file;
  if (!file) throw badRequest('No file uploaded');
  if (file.size > MAX_UPLOAD_BYTES) {
    throw badRequest(`File exceeds the ${MAX_UPLOAD_BYTES / 1024 / 1024} MB limit`);
  }

  const asset =
    storageProvider === 'cloudinary'
      ? await uploadBuffer(file.buffer, {
          resource_type: 'auto',
          use_filename: true,
          unique_filename: true,
          // Keep large originals usable without paying for eager transforms.
          transformation: assetTransformation(file.mimetype),
        })
      : await uploadToNeonStorage(file.buffer, file.mimetype);

  const [item] = await db
    .insert(media)
    .values({
      fileName: file.originalname,
      url: asset.url,
      publicId: asset.publicId,
      resourceType: asset.resourceType,
      mimeType: file.mimetype,
      fileSize: asset.bytes ?? file.size,
      width: asset.width ?? null,
      height: asset.height ?? null,
      altText: typeof req.body?.altText === 'string' ? req.body.altText : null,
      uploadedById: authReq.user.id,
    })
    .returning();

  await logActivity({
    userId: authReq.user.id,
    action: 'media.upload',
    entityType: 'media',
    entityId: item.id,
    description: `Uploaded ${item.fileName}`,
    ipAddress: req.ip,
    metadata: { bytes: item.fileSize, mimeType: item.mimeType },
  });

  return created(res, serializeMedia(item), 'File uploaded');
}

function assetTransformation(mimeType: string) {
  if (!mimeType.startsWith('image/') || mimeType === 'image/svg+xml') return undefined;
  return [{ width: 2000, height: 2000, crop: 'limit' }, { quality: 'auto', fetch_format: 'auto' }];
}

export async function updateMedia(req: Request, res: Response): Promise<Response> {
  const authReq = req as AuthenticatedRequest;
  const patch = req.body as z.infer<typeof updateMediaSchema>;
  const id = req.params.id as string;

  const [item] = await db
    .update(media)
    .set({
      ...(patch.fileName !== undefined ? { fileName: patch.fileName } : {}),
      ...(patch.altText !== undefined ? { altText: patch.altText } : {}),
    })
    .where(eq(media.id, id))
    .returning();

  if (!item) throw notFound('Media not found');

  await logActivity({
    userId: authReq.user.id,
    action: 'media.update',
    entityType: 'media',
    entityId: id,
    ipAddress: req.ip,
  });

  return ok(res, serializeMedia(item), 'Media updated');
}

export async function deleteMedia(req: Request, res: Response): Promise<Response> {
  const authReq = req as AuthenticatedRequest;
  const id = req.params.id as string;

  const [item] = await db.select().from(media).where(eq(media.id, id)).limit(1);
  if (!item) throw notFound('Media not found');

  try {
    await deleteStoredAsset(item.publicId, item.resourceType);
  } catch (error) {
    console.warn('[media] Asset delete failed, removing row anyway', error);
  }

  await db.delete(media).where(eq(media.id, id));

  await logActivity({
    userId: authReq.user.id,
    action: 'media.delete',
    entityType: 'media',
    entityId: id,
    description: `Deleted ${item.fileName}`,
    ipAddress: req.ip,
  });

  return ok(res, { id }, 'Media deleted');
}

export async function bulkDeleteMedia(req: Request, res: Response): Promise<Response> {
  const authReq = req as AuthenticatedRequest;
  const { ids } = req.body as { ids: string[] };

  const rows = await db.select().from(media).where(inArray(media.id, ids));

  await Promise.all(
    rows.map(async (row) => {
      try {
        await deleteStoredAsset(row.publicId, row.resourceType);
      } catch (error) {
        console.warn(`[media] Asset delete failed for ${row.id}`, error);
      }
    })
  );

  const deleted = await db.delete(media).where(inArray(media.id, ids)).returning({ id: media.id });

  await logActivity({
    userId: authReq.user.id,
    action: 'media.bulk_delete',
    entityType: 'media',
    description: `Deleted ${deleted.length} media items`,
    ipAddress: req.ip,
  });

  return ok(res, { deleted: deleted.length }, 'Media deleted');
}

export async function getMediaStats(_req: Request, res: Response): Promise<Response> {
  const [row] = await db
    .select({
      total: sql<number>`count(*)::int`,
      size: sql<number>`coalesce(sum(${media.fileSize}), 0)::bigint`,
      images: sql<number>`count(*) filter (where ${media.mimeType} like 'image/%')::int`,
      videos: sql<number>`count(*) filter (where ${media.mimeType} like 'video/%')::int`,
    })
    .from(media);

  return ok(res, { ...row, size: Number(row.size) });
}
