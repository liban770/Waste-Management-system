import { Router } from 'express';
import { validate } from '../../common/middleware/validate.js';
import { authenticate, requirePermission } from '../../common/middleware/authenticate.js';
import { uuidParamSchema } from '../../common/validators/common.schemas.js';
import { contractsController } from './contracts.controller.js';
import {
  createServicePlanSchema,
  updateServicePlanSchema,
  servicePlanQuerySchema,
  createContractSchema,
  updateContractSchema,
  contractActionNoteSchema,
  renewContractSchema,
  cancelContractSchema,
  contractQuerySchema,
} from './contracts.schemas.js';

export const contractsRouter = Router();

contractsRouter.use(authenticate);

// Service Plans
contractsRouter.get(
  '/plans',
  requirePermission('contracts:view'),
  validate({ query: servicePlanQuerySchema }),
  contractsController.listPlans
);
contractsRouter.post(
  '/plans',
  requirePermission('contracts:manage'),
  validate({ body: createServicePlanSchema }),
  contractsController.createPlan
);
contractsRouter.patch(
  '/plans/:id',
  requirePermission('contracts:manage'),
  validate({ params: uuidParamSchema, body: updateServicePlanSchema }),
  contractsController.updatePlan
);
contractsRouter.delete(
  '/plans/:id',
  requirePermission('contracts:manage'),
  validate({ params: uuidParamSchema }),
  contractsController.deletePlan
);

// Contracts & Subscriptions
contractsRouter.get(
  '/',
  requirePermission('contracts:view'),
  validate({ query: contractQuerySchema }),
  contractsController.listContracts
);
contractsRouter.get('/summary', requirePermission('contracts:view'), contractsController.getSummary);
contractsRouter.get(
  '/:id',
  requirePermission('contracts:view'),
  validate({ params: uuidParamSchema }),
  contractsController.getContract
);
contractsRouter.post(
  '/',
  requirePermission('contracts:manage'),
  validate({ body: createContractSchema }),
  contractsController.createContract
);
contractsRouter.patch(
  '/:id',
  requirePermission('contracts:manage'),
  validate({ params: uuidParamSchema, body: updateContractSchema }),
  contractsController.updateContract
);
contractsRouter.post(
  '/:id/activate',
  requirePermission('contracts:manage'),
  validate({ params: uuidParamSchema, body: contractActionNoteSchema }),
  contractsController.activateContract
);
contractsRouter.post(
  '/:id/pause',
  requirePermission('contracts:manage'),
  validate({ params: uuidParamSchema, body: contractActionNoteSchema }),
  contractsController.pauseContract
);
contractsRouter.post(
  '/:id/resume',
  requirePermission('contracts:manage'),
  validate({ params: uuidParamSchema, body: contractActionNoteSchema }),
  contractsController.resumeContract
);
contractsRouter.post(
  '/:id/renew',
  requirePermission('contracts:manage'),
  validate({ params: uuidParamSchema, body: renewContractSchema }),
  contractsController.renewContract
);
contractsRouter.post(
  '/:id/cancel',
  requirePermission('contracts:manage'),
  validate({ params: uuidParamSchema, body: cancelContractSchema }),
  contractsController.cancelContract
);
contractsRouter.delete(
  '/:id',
  requirePermission('contracts:manage'),
  validate({ params: uuidParamSchema }),
  contractsController.deleteContract
);
