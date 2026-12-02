import { Router } from 'express';
import { validate } from '../../common/middleware/validate.js';
import { authenticate, requirePermission } from '../../common/middleware/authenticate.js';
import { uuidParamSchema } from '../../common/validators/common.schemas.js';
import { routesController } from './routes.controller.js';
import {
  createRouteSchema,
  updateRouteSchema,
  routeQuerySchema,
  routeStopInputSchema,
  updateRouteStopSchema,
  routeStopParamsSchema,
  createRouteRunSchema,
  updateRouteRunSchema,
  routeRunParamsSchema,
} from './routes.schemas.js';

export const routesRouter = Router();

routesRouter.use(authenticate);

routesRouter.get('/', requirePermission('routes:view'), validate({ query: routeQuerySchema }), routesController.listRoutes);
routesRouter.get('/:id', requirePermission('routes:view'), validate({ params: uuidParamSchema }), routesController.getRoute);
routesRouter.post('/', requirePermission('routes:manage'), validate({ body: createRouteSchema }), routesController.createRoute);
routesRouter.patch('/:id', requirePermission('routes:manage'), validate({ params: uuidParamSchema, body: updateRouteSchema }), routesController.updateRoute);
routesRouter.delete('/:id', requirePermission('routes:manage'), validate({ params: uuidParamSchema }), routesController.deleteRoute);

// Stops
routesRouter.post('/:id/stops', requirePermission('routes:manage'), validate({ params: uuidParamSchema, body: routeStopInputSchema }), routesController.addStop);
routesRouter.patch('/:id/stops/:stopId', requirePermission('routes:manage'), validate({ params: routeStopParamsSchema, body: updateRouteStopSchema }), routesController.updateStop);
routesRouter.delete('/:id/stops/:stopId', requirePermission('routes:manage'), validate({ params: routeStopParamsSchema }), routesController.deleteStop);

// Runs & Completion Tracking
routesRouter.post('/:id/runs', requirePermission('routes:manage'), validate({ params: uuidParamSchema, body: createRouteRunSchema }), routesController.startRun);
routesRouter.patch('/:id/runs/:runId', requirePermission('routes:manage'), validate({ params: routeRunParamsSchema, body: updateRouteRunSchema }), routesController.updateRun);
