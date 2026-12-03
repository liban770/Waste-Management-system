import type { Request, Response } from 'express';
import { sendSuccess } from '../../common/utils/apiResponse.js';
import { reportsService } from './reports.service.js';
import type { ReportFilterQuery, ExportReportQuery } from './reports.schemas.js';

export const reportsController = {
  async getExecutiveReport(req: Request, res: Response) {
    const query = (res.locals.validated?.query as ReportFilterQuery) ?? {};
    const report = await reportsService.getExecutiveReport(query, req.user!);
    return sendSuccess(res, report);
  },

  async getFinancialReport(req: Request, res: Response) {
    const query = (res.locals.validated?.query as ReportFilterQuery) ?? {};
    const report = await reportsService.getFinancialReport(query, req.user!);
    return sendSuccess(res, report);
  },

  async getFleetReport(req: Request, res: Response) {
    const query = (res.locals.validated?.query as ReportFilterQuery) ?? {};
    const report = await reportsService.getFleetReport(query, req.user!);
    return sendSuccess(res, report);
  },

  async exportReport(req: Request, res: Response) {
    const query = res.locals.validated?.query as ExportReportQuery;
    const context = { ipAddress: req.ip, userAgent: req.get('user-agent') };
    const result = await reportsService.exportReport(query, req.user!, context);

    res.setHeader('Content-Type', result.contentType);
    res.setHeader('Content-Disposition', `attachment; filename="${result.filename}"`);
    return res.status(200).send(result.content);
  },
};
