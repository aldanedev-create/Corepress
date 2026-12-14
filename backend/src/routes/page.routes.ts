import { Router } from 'express';
import {
  createPage,
  createPageSchema,
  deletePage,
  getPage,
  getPageBySlug,
  listPages,
  updatePage,
  updatePageSchema,
} from '../controllers/page.controller';
import { authenticate, optionalAuth } from '../middleware/auth';
import { authorize } from '../middleware/role';
import { idParams, validate } from '../middleware/validate';
import { asyncHandler } from '../utils/asyncHandler';

const router = Router();

router.get('/', optionalAuth, asyncHandler(listPages));
router.get('/slug/:slug', optionalAuth, asyncHandler(getPageBySlug));
router.get('/:id', optionalAuth, validate(idParams, 'params'), asyncHandler(getPage));

router.post(
  '/',
  authenticate,
  authorize(['author']),
  validate(createPageSchema),
  asyncHandler(createPage)
);

router.put(
  '/:id',
  authenticate,
  authorize(['author']),
  validate(idParams, 'params'),
  validate(updatePageSchema),
  asyncHandler(updatePage)
);

router.delete(
  '/:id',
  authenticate,
  authorize(['admin']),
  validate(idParams, 'params'),
  asyncHandler(deletePage)
);

export default router;
