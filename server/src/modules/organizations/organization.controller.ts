import type { Request, Response } from 'express';
import { sendPaginated, sendSuccess } from '../../common/utils/apiResponse.js';
import { organizationService } from './organization.service.js';
import type {
  OrganizationQuery,
  UpdateOrganizationStatusInput,
  UpdateOrganizationInput,
} from './organization.schemas.js';

export const organizationController = {
  async list(req: Request, res: Response) {
    const query = res.locals.validated?.query as OrganizationQuery;
    const { items, total } = await organizationService.listOrganizations(query, req.user!);
    return sendPaginated(res, items, {
      page: query.page,
      pageSize: query.pageSize,
      totalItems: total,
    });
  },

  async getById(req: Request, res: Response) {
    const id = req.params.id as string;
    const org = await organizationService.getOrganizationById(id, req.user!);
    return sendSuccess(res, org);
  },

  async updateStatus(req: Request, res: Response) {
    const id = req.params.id as string;
    const input = req.body as UpdateOrganizationStatusInput;
    const context = { ipAddress: req.ip, userAgent: req.get('user-agent') };

    const updated = await organizationService.updateOrganizationStatus(id, input, req.user!, context);
    return sendSuccess(res, updated);
  },

  async update(req: Request, res: Response) {
    const id = req.params.id as string;
    const input = req.body as UpdateOrganizationInput;
    const context = { ipAddress: req.ip, userAgent: req.get('user-agent') };

    const updated = await organizationService.updateOrganization(id, input, req.user!, context);
    return sendSuccess(res, updated);
  },
};
