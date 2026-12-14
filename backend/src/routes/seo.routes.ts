import { Router } from 'express';
import {
  analyze,
  analyzeSchema,
  generatePostSeo,
  robots,
  sitemap,
  validateSeo,
  validateSeoSchema,
} from '../controllers/seo.controller';
import { authenticate } from '../middleware/auth';
import { authorize } from '../middleware/role';
import { idParams, validate } from '../middleware/validate';
import { asyncHandler } from '../utils/asyncHandler';

const router = Router();

router.post(
  '/analyze',
  authenticate,
  authorize(['author']),
  validate(analyzeSchema),
  asyncHandler(analyze)
);

router.post(
  '/validate',
  authenticate,
  authorize(['author']),
  validate(validateSeoSchema),
  asyncHandler(validateSeo)
);

router.get(
  '/post/:id',
  authenticate,
  authorize(['author']),
  validate(idParams, 'params'),
  asyncHandler(generatePostSeo)
);

router.get('/sitemap.xml', asyncHandler(sitemap));
router.get('/robots.txt', asyncHandler(robots));

export default router;
