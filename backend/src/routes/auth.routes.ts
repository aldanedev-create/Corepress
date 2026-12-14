import { Router } from 'express';
import {
  changePasswordSchema,
  getMe,
  login,
  loginSchema,
  logout,
  register,
  registerSchema,
  updatePassword,
  updateProfile,
  updateProfileSchema,
} from '../controllers/auth.controller';
import { authenticate } from '../middleware/auth';
import { authorize } from '../middleware/role';
import { validate } from '../middleware/validate';
import { authLimiter } from '../middleware/security';
import { asyncHandler } from '../utils/asyncHandler';

const router = Router();

router.post('/login', authLimiter, validate(loginSchema), asyncHandler(login));
router.post('/logout', asyncHandler(logout));
router.get('/me', authenticate, asyncHandler(getMe));

// Registration is admin-only: no open signup on a public CMS.
router.post(
  '/register',
  authenticate,
  authorize(['admin']),
  validate(registerSchema),
  asyncHandler(register)
);

router.put(
  '/profile',
  authenticate,
  validate(updateProfileSchema),
  asyncHandler(updateProfile)
);

router.post(
  '/change-password',
  authenticate,
  validate(changePasswordSchema),
  asyncHandler(updatePassword)
);

export default router;
