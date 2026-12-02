import type { Request, Response } from 'express';
import { sendCreated, sendSuccess } from '../../common/utils/apiResponse.js';
import { rolesService } from './roles.service.js';
import type { CreateRoleInput, UpdateRoleInput, RoleQuery } from './roles.schemas.js';

export const rolesController = {
  async listPermissions(_req: Request, res: Response) {
    const permissions = await rolesService.listPermissions();
    return sendSuccess(res, permissions);
  },

  async listRoles(req: Request, res: Response) {
    const query = (res.locals.validated?.query as RoleQuery) ?? {};
    const roles = await rolesService.listRoles(query, req.user!);
    return sendSuccess(res, roles);
  },

  async getRole(req: Request, res: Response) {
    const id = req.params.id as string;
    const role = await rolesService.getRoleById(id, req.user!);
    return sendSuccess(res, role);
  },

  async createRole(req: Request, res: Response) {
    const input = req.body as CreateRoleInput;
    const context = { ipAddress: req.ip, userAgent: req.get('user-agent') };
    const role = await rolesService.createCustomRole(input, req.user!, context);
    return sendCreated(res, role);
  },

  async updateRole(req: Request, res: Response) {
    const id = req.params.id as string;
    const input = req.body as UpdateRoleInput;
    const context = { ipAddress: req.ip, userAgent: req.get('user-agent') };
    const role = await rolesService.updateRole(id, input, req.user!, context);
    return sendSuccess(res, role);
  },

  async deleteRole(req: Request, res: Response) {
    const id = req.params.id as string;
    const context = { ipAddress: req.ip, userAgent: req.get('user-agent') };
    await rolesService.deleteCustomRole(id, req.user!, context);
    return sendSuccess(res, { message: 'Role deleted successfully' });
  },
};
