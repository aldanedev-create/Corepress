import { Router } from 'express';
import { z } from 'zod';
import {
  bulkDeletePosts,
  createPost,
  createPostSchema,
  deletePost,
  getPost,
  getPostBySlug,
  getPostStats,
  getRelatedPosts,
  listPosts,
  listPostsQuerySchema,
  searchPosts,
  togglePublish,
  updatePost,
  updatePostSchema,
} from '../controllers/post.controller';
import { authenticate, optionalAuth } from '../middleware/auth';
import { authorize } from '../middleware/role';
import { idParams, validate } from '../middleware/validate';
import { asyncHandler } from '../utils/asyncHandler';

const router = Router();

router.get('/', optionalAuth, validate(listPostsQuerySchema, 'query'), asyncHandler(listPosts));

router.get(
  '/search',
  validate(z.object({ q: z.string().min(2).max(200) }), 'query'),
  asyncHandler(searchPosts)
);

router.get('/stats', authenticate, authorize(['author']), asyncHandler(getPostStats));

router.get('/slug/:slug', optionalAuth, asyncHandler(getPostBySlug));

router.get('/:id/related', validate(idParams, 'params'), asyncHandler(getRelatedPosts));

router.get('/:id', optionalAuth, validate(idParams, 'params'), asyncHandler(getPost));

router.post(
  '/',
  authenticate,
  authorize(['author']),
  validate(createPostSchema),
  asyncHandler(createPost)
);

router.post(
  '/bulk-delete',
  authenticate,
  authorize(['editor']),
  validate(z.object({ ids: z.array(z.string().uuid()).min(1).max(100) })),
  asyncHandler(bulkDeletePosts)
);

router.put(
  '/:id',
  authenticate,
  authorize(['author']),
  validate(idParams, 'params'),
  validate(updatePostSchema),
  asyncHandler(updatePost)
);

router.patch(
  '/:id/publish',
  authenticate,
  authorize(['editor']),
  validate(idParams, 'params'),
  asyncHandler(togglePublish)
);

router.delete(
  '/:id',
  authenticate,
  authorize(['author']),
  validate(idParams, 'params'),
  asyncHandler(deletePost)
);

export default router;
