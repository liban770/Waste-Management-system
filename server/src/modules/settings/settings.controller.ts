import type { Request, Response } from 'express';
import { sendSuccess } from '../../common/utils/apiResponse.js';
import { settingsService } from './settings.service.js';
import type {
  UpdateOrganizationProfileInput,
  UpsertSystemSettingInput,
  AuditLogQuery,
} from './settings.schemas.js';

export const settingsController = {
  async getOrganizationSettings(req: Request, res: Response) {
    const org = await settingsService.getOrganizationSettings(req.user!);
    return sendSuccess(res, org);
  },

  async updateOrganizationSettings(req: Request, res: Response) {
    const input = req.body as UpdateOrganizationProfileInput;
    const context = { ipAddress: req.ip, userAgent: req.get('user-agent') };
    const updated = await settingsService.updateOrganizationSettings(input, req.user!, context);
    return sendSuccess(res, updated);
  },

  async listSystemSettings(req: Request, res: Response) {
    const settings = await settingsService.listSystemSettings(req.user!);
    return sendSuccess(res, settings);
  },

  async upsertSystemSetting(req: Request, res: Response) {
    const key = req.params.key as string;
    const input = req.body as UpsertSystemSettingInput;
    const context = { ipAddress: req.ip, userAgent: req.get('user-agent') };
    const setting = await settingsService.upsertSystemSetting(key, input, req.user!, context);
    return sendSuccess(res, setting);
  },

  async listAuditLogs(req: Request, res: Response) {
    const query = (res.locals.validated?.query as AuditLogQuery) ?? { limit: 50 };
    const logs = await settingsService.listAuditLogs(query, req.user!);
    return sendSuccess(res, logs);
  },
};
