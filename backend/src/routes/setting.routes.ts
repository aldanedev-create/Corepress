import { Router } from 'express';
import {
  navigationSchema,
  readNavigation,
  readSettings,
  reset,
  updateNavigation,
  updateSettings,
  updateSettingsSchema,
} from '../controllers/setting.controller';
import { authenticate } from '../middleware/auth';
import { authorize } from '../middleware/role';
import { validate } from '../middleware/validate';
import { asyncHandler } from '../utils/asyncHandler';

const router = Router();

router.get('/', asyncHandler(readSettings));
router.get('/navigation', asyncHandler(readNavigation));

router.put(
  '/',
  authenticate,
  authorize(['admin']),
  validate(updateSettingsSchema),
  asyncHandler(updateSettings)
);

router.put(
  '/navigation',
  authenticate,
  authorize(['admin']),
  validate(navigationSchema),
  asyncHandler(updateNavigation)
);

router.post('/reset', authenticate, authorize(['admin']), asyncHandler(reset));

export default router;
