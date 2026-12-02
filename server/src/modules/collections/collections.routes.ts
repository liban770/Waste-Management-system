import { Router } from 'express';
import { validate } from '../../common/middleware/validate.js';
import { authenticate, requirePermission } from '../../common/middleware/authenticate.js';
import { uuidParamSchema } from '../../common/validators/common.schemas.js';
import { collectionsController } from './collections.controller.js';
import {
  createCollectionSchema,
  updateCollectionSchema,
  approveCollectionSchema,
  scheduleCollectionSchema,
  assignCollectionSchema,
  startCollectionSchema,
  completeCollectionSchema,
  cancelCollectionSchema,
  failCollectionSchema,
  collectionQuerySchema,
} from './collections.schemas.js';

export const collectionsRouter = Router();

collectionsRouter.use(authenticate);

// List & Summary
collectionsRouter.get('/', requirePermission('collections:view'), validate({ query: collectionQuerySchema }), collectionsController.listCollections);
collectionsRouter.get('/summary', requirePermission('collections:view'), collectionsController.getSummary);
collectionsRouter.get('/:id', requirePermission('collections:view'), validate({ params: uuidParamSchema }), collectionsController.getCollection);

// Create, Update, Delete
collectionsRouter.post('/', requirePermission('collections:create'), validate({ body: createCollectionSchema }), collectionsController.createCollection);
collectionsRouter.patch('/:id', requirePermission('collections:update'), validate({ params: uuidParamSchema, body: updateCollectionSchema }), collectionsController.updateCollection);
collectionsRouter.delete('/:id', requirePermission('collections:update'), validate({ params: uuidParamSchema }), collectionsController.deleteCollection);

// Workflow State Transitions
collectionsRouter.post('/:id/approve', requirePermission('collections:approve'), validate({ params: uuidParamSchema, body: approveCollectionSchema }), collectionsController.approveCollection);
collectionsRouter.post('/:id/schedule', requirePermission('collections:approve'), validate({ params: uuidParamSchema, body: scheduleCollectionSchema }), collectionsController.scheduleCollection);
collectionsRouter.post('/:id/assign', requirePermission('collections:update'), validate({ params: uuidParamSchema, body: assignCollectionSchema }), collectionsController.assignCollection);
collectionsRouter.post('/:id/start', requirePermission('collections:update'), validate({ params: uuidParamSchema, body: startCollectionSchema }), collectionsController.startCollection);
collectionsRouter.post('/:id/complete', requirePermission('collections:update'), validate({ params: uuidParamSchema, body: completeCollectionSchema }), collectionsController.completeCollection);
collectionsRouter.post('/:id/cancel', requirePermission('collections:update'), validate({ params: uuidParamSchema, body: cancelCollectionSchema }), collectionsController.cancelCollection);
collectionsRouter.post('/:id/fail', requirePermission('collections:update'), validate({ params: uuidParamSchema, body: failCollectionSchema }), collectionsController.failCollection);
