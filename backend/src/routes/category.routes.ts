import { Router } from 'express';
import {
  createCategory,
  createCategorySchema,
  deleteCategory,
  getCategory,
  getCategoryBySlug,
  getCategoryTree,
  listCategories,
  updateCategory,
  updateCategorySchema,
} from '../controllers/category.controller';
import { authenticate } from '../middleware/auth';
import { authorize } from '../middleware/role';
import { idParams, validate } from '../middleware/validate';
import { asyncHandler } from '../utils/asyncHandler';

const router = Router();

router.get('/', asyncHandler(listCategories));
router.get('/tree', asyncHandler(getCategoryTree));
router.get('/slug/:slug', asyncHandler(getCategoryBySlug));
router.get('/:id', validate(idParams, 'params'), asyncHandler(getCategory));

router.post(
  '/',
  authenticate,
  authorize(['editor']),
  validate(createCategorySchema),
  asyncHandler(createCategory)
);

router.put(
  '/:id',
  authenticate,
  authorize(['editor']),
  validate(idParams, 'params'),
  validate(updateCategorySchema),
  asyncHandler(updateCategory)
);

router.delete(
  '/:id',
  authenticate,
  authorize(['admin']),
  validate(idParams, 'params'),
  asyncHandler(deleteCategory)
);

export default router;
