import type { Request, Response } from 'express';
import { sendSuccess } from '../../common/utils/apiResponse.js';
import { dashboardService } from './dashboard.service.js';

export const dashboardController = {
  async getDashboard(req: Request, res: Response) {
    const data = await dashboardService.getDashboard(req.user!);
    return sendSuccess(res, data);
  },
};
