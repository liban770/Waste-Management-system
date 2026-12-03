import { Router } from 'express';
import { validate } from '../../common/middleware/validate.js';
import { authenticate, requirePermission } from '../../common/middleware/authenticate.js';
import { reportsController } from './reports.controller.js';
import { reportFilterQuerySchema, exportReportQuerySchema } from './reports.schemas.js';

export const reportsRouter = Router();

reportsRouter.use(authenticate);

reportsRouter.get(
  '/executive',
  requirePermission('reports:view'),
  validate({ query: reportFilterQuerySchema }),
  reportsController.getExecutiveReport
);
reportsRouter.get(
  '/financial',
  requirePermission('reports:view'),
  validate({ query: reportFilterQuerySchema }),
  reportsController.getFinancialReport
);
reportsRouter.get(
  '/fleet',
  requirePermission('reports:view'),
  validate({ query: reportFilterQuerySchema }),
  reportsController.getFleetReport
);
reportsRouter.get(
  '/export',
  requirePermission('reports:export'),
  validate({ query: exportReportQuerySchema }),
  reportsController.exportReport
);
