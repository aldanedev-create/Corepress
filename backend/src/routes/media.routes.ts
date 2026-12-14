import { Router } from 'express';
import { z } from 'zod';
import {
  bulkDeleteMedia,
  deleteMedia,
  getMedia,
  getMediaStats,
  listMedia,
  listMediaQuerySchema,
  updateMedia,
  updateMediaSchema,
  uploadMedia,
} from '../controllers/media.controller';
import { authenticate } from '../middleware/auth';
import { authorize } from '../middleware/role';
import { idParams, validate } from '../middleware/validate';
import { upload } from '../middleware/upload';
import { uploadLimiter } from '../middleware/security';
import { asyncHandler } from '../utils/asyncHandler';

const router = Router();

router.use(authenticate);

router.get('/', validate(listMediaQuerySchema, 'query'), asyncHandler(listMedia));
router.get('/stats', authorize(['editor']), asyncHandler(getMediaStats));

router.post(
  '/upload',
  authorize(['author']),
  uploadLimiter,
  upload.single('file'),
  asyncHandler(uploadMedia)
);

router.post(
  '/bulk-delete',
  authorize(['editor']),
  validate(z.object({ ids: z.array(z.string().uuid()).min(1).max(50) })),
  asyncHandler(bulkDeleteMedia)
);

router.get('/:id', validate(idParams, 'params'), asyncHandler(getMedia));

router.put(
  '/:id',
  authorize(['author']),
  validate(idParams, 'params'),
  validate(updateMediaSchema),
  asyncHandler(updateMedia)
);

router.delete(
  '/:id',
  authorize(['editor']),
  validate(idParams, 'params'),
  asyncHandler(deleteMedia)
);

export default router;
