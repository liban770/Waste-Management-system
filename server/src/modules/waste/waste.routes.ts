import { Router } from 'express';
import { validate } from '../../common/middleware/validate.js';
import { authenticate, requirePermission } from '../../common/middleware/authenticate.js';
import { uuidParamSchema } from '../../common/validators/common.schemas.js';
import { wasteController } from './waste.controller.js';
import {
  createWasteCategorySchema,
  updateWasteCategorySchema,
  wasteCategoryQuerySchema,
  createWasteTypeSchema,
  updateWasteTypeSchema,
  wasteTypeQuerySchema,
  createWasteRecordSchema,
  updateWasteRecordSchema,
  wasteRecordQuerySchema,
  wasteReportQuerySchema,
} from './waste.schemas.js';

export const wasteRouter = Router();

wasteRouter.use(authenticate);

// Waste Categories
wasteRouter.get('/categories', requirePermission('waste:view'), validate({ query: wasteCategoryQuerySchema }), wasteController.listCategories);
wasteRouter.post('/categories', requirePermission('waste:manage'), validate({ body: createWasteCategorySchema }), wasteController.createCategory);
wasteRouter.patch('/categories/:id', requirePermission('waste:manage'), validate({ params: uuidParamSchema, body: updateWasteCategorySchema }), wasteController.updateCategory);
wasteRouter.delete('/categories/:id', requirePermission('waste:manage'), validate({ params: uuidParamSchema }), wasteController.deleteCategory);

// Waste Types
wasteRouter.get('/types', requirePermission('waste:view'), validate({ query: wasteTypeQuerySchema }), wasteController.listWasteTypes);
wasteRouter.post('/types', requirePermission('waste:manage'), validate({ body: createWasteTypeSchema }), wasteController.createWasteType);
wasteRouter.patch('/types/:id', requirePermission('waste:manage'), validate({ params: uuidParamSchema, body: updateWasteTypeSchema }), wasteController.updateWasteType);
wasteRouter.delete('/types/:id', requirePermission('waste:manage'), validate({ params: uuidParamSchema }), wasteController.deleteWasteType);

// Waste Records & Disposal Tracking
wasteRouter.get('/records', requirePermission('waste:view'), validate({ query: wasteRecordQuerySchema }), wasteController.listWasteRecords);
wasteRouter.get('/records/:id', requirePermission('waste:view'), validate({ params: uuidParamSchema }), wasteController.getWasteRecord);
wasteRouter.post('/records', requirePermission('waste:manage'), validate({ body: createWasteRecordSchema }), wasteController.createWasteRecord);
wasteRouter.patch('/records/:id', requirePermission('waste:manage'), validate({ params: uuidParamSchema, body: updateWasteRecordSchema }), wasteController.updateWasteRecord);
wasteRouter.delete('/records/:id', requirePermission('waste:manage'), validate({ params: uuidParamSchema }), wasteController.deleteWasteRecord);

// Waste Reports Summary
wasteRouter.get('/reports/summary', requirePermission('waste:view'), validate({ query: wasteReportQuerySchema }), wasteController.getReportSummary);
