import { Router } from 'express';
import { validate } from '../../common/middleware/validate.js';
import { authenticate, requirePermission } from '../../common/middleware/authenticate.js';
import { uuidParamSchema } from '../../common/validators/common.schemas.js';
import { usersController } from './users.controller.js';
import { createUserSchema, updateUserSchema, userQuerySchema } from './users.schemas.js';

export const usersRouter = Router();

usersRouter.use(authenticate);

usersRouter.get('/', requirePermission('users:view'), validate({ query: userQuerySchema }), usersController.listUsers);
usersRouter.get('/:id', requirePermission('users:view'), validate({ params: uuidParamSchema }), usersController.getUser);
usersRouter.post('/', requirePermission('users:manage'), validate({ body: createUserSchema }), usersController.createUser);
usersRouter.patch(
  '/:id',
  requirePermission('users:manage'),
  validate({ params: uuidParamSchema, body: updateUserSchema }),
  usersController.updateUser
);
usersRouter.delete('/:id', requirePermission('users:manage'), validate({ params: uuidParamSchema }), usersController.deleteUser);
