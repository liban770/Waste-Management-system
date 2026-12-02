import type { Request, Response } from 'express';
import { sendSuccess } from '../../common/utils/apiResponse.js';
import { healthService } from './health.service.js';

export const healthController = {
  liveness(_req: Request, res: Response) {
    return sendSuccess(res, healthService.getLiveness());
  },

  async readiness(_req: Request, res: Response) {
    const readiness = await healthService.getReadiness();
    return sendSuccess(res, readiness, readiness.status === 'ok' ? 200 : 503);
  },
};
