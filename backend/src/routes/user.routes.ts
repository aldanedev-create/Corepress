import { Router } from 'express';
import {
  createUserHandler,
  createUserSchema,
  deleteUser,
  getUser,
  listUsers,
  updateUser,
  updateUserSchema,
} from '../controllers/user.controller';
import { authenticate } from '../middleware/auth';
import { authorize } from '../middleware/role';
import { idParams, validate } from '../middleware/validate';
import { asyncHandler } from '../utils/asyncHandler';

const router = Router();

router.use(authenticate);

router.get('/', authorize(['admin']), asyncHandler(listUsers));
router.get('/:id', authorize(['admin']), validate(idParams, 'params'), asyncHandler(getUser));
router.post('/', authorize(['admin']), validate(createUserSchema), asyncHandler(createUserHandler));

router.put(
  '/:id',
  authorize(['admin']),
  validate(idParams, 'params'),
  validate(updateUserSchema),
  asyncHandler(updateUser)
);

router.delete(
  '/:id',
  authorize(['admin']),
  validate(idParams, 'params'),
  asyncHandler(deleteUser)
);

export default router;
