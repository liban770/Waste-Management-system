import type { Request, Response } from 'express';
import { sendCreated, sendSuccess } from '../../common/utils/apiResponse.js';
import { usersService } from './users.service.js';
import type { CreateUserInput, UpdateUserInput, UserQuery } from './users.schemas.js';

export const usersController = {
  async listUsers(req: Request, res: Response) {
    const query = (res.locals.validated?.query as UserQuery) ?? {};
    const users = await usersService.listUsers(query, req.user!);
    return sendSuccess(res, users);
  },

  async getUser(req: Request, res: Response) {
    const id = req.params.id as string;
    const user = await usersService.getUserById(id, req.user!);
    return sendSuccess(res, user);
  },

  async createUser(req: Request, res: Response) {
    const input = req.body as CreateUserInput;
    const context = { ipAddress: req.ip, userAgent: req.get('user-agent') };
    const created = await usersService.createUser(input, req.user!, context);
    return sendCreated(res, created);
  },

  async updateUser(req: Request, res: Response) {
    const id = req.params.id as string;
    const input = req.body as UpdateUserInput;
    const context = { ipAddress: req.ip, userAgent: req.get('user-agent') };
    const updated = await usersService.updateUser(id, input, req.user!, context);
    return sendSuccess(res, updated);
  },

  async deleteUser(req: Request, res: Response) {
    const id = req.params.id as string;
    const context = { ipAddress: req.ip, userAgent: req.get('user-agent') };
    await usersService.deleteUser(id, req.user!, context);
    return sendSuccess(res, { message: 'User deleted successfully' });
  },
};
