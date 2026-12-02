import { Router } from 'express';
import { validate } from '../../common/middleware/validate.js';
import { authenticate, requireSuperAdmin } from '../../common/middleware/authenticate.js';
import { uuidParamSchema } from '../../common/validators/common.schemas.js';
import { organizationController } from './organization.controller.js';
import {
  organizationQuerySchema,
  updateOrganizationStatusSchema,
  updateOrganizationSchema,
} from './organization.schemas.js';

export const organizationRouter = Router();

organizationRouter.use(authenticate);

organizationRouter.get('/', validate({ query: organizationQuerySchema }), organizationController.list);
organizationRouter.get('/:id', validate({ params: uuidParamSchema }), organizationController.getById);

organizationRouter.patch(
  '/:id/status',
  requireSuperAdmin,
  validate({ params: uuidParamSchema, body: updateOrganizationStatusSchema }),
  organizationController.updateStatus,
);

organizationRouter.patch(
  '/:id',
  validate({ params: uuidParamSchema, body: updateOrganizationSchema }),
  organizationController.update,
);
