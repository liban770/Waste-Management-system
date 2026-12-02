import { Router } from 'express';
import { healthController } from './health.controller.js';

export const healthRouter = Router();

/** GET /api/v1/health - liveness probe */
healthRouter.get('/', healthController.liveness);

/** GET /api/v1/health/ready - readiness probe (checks PostgreSQL) */
healthRouter.get('/ready', healthController.readiness);
