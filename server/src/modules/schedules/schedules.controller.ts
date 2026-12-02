import type { Request, Response } from 'express';
import { sendCreated, sendSuccess } from '../../common/utils/apiResponse.js';
import { schedulesService } from './schedules.service.js';
import type {
  CreateScheduleInput,
  UpdateScheduleInput,
  ScheduleQuery,
  CalendarQuery,
} from './schedules.schemas.js';

export const schedulesController = {
  async listSchedules(req: Request, res: Response) {
    const query = (res.locals.validated?.query as ScheduleQuery) ?? {};
    const schedules = await schedulesService.listSchedules(query, req.user!);
    return sendSuccess(res, schedules);
  },

  async getCalendar(req: Request, res: Response) {
    const query = (res.locals.validated?.query as CalendarQuery) ?? {};
    const calendar = await schedulesService.getScheduleCalendar(query, req.user!);
    return sendSuccess(res, calendar);
  },

  async getSchedule(req: Request, res: Response) {
    const id = req.params.id as string;
    const schedule = await schedulesService.getScheduleById(id, req.user!);
    return sendSuccess(res, schedule);
  },

  async createSchedule(req: Request, res: Response) {
    const input = req.body as CreateScheduleInput;
    const context = { ipAddress: req.ip, userAgent: req.get('user-agent') };
    const created = await schedulesService.createSchedule(input, req.user!, context);
    return sendCreated(res, created);
  },

  async updateSchedule(req: Request, res: Response) {
    const id = req.params.id as string;
    const input = req.body as UpdateScheduleInput;
    const context = { ipAddress: req.ip, userAgent: req.get('user-agent') };
    const updated = await schedulesService.updateSchedule(id, input, req.user!, context);
    return sendSuccess(res, updated);
  },

  async deleteSchedule(req: Request, res: Response) {
    const id = req.params.id as string;
    const context = { ipAddress: req.ip, userAgent: req.get('user-agent') };
    await schedulesService.deleteSchedule(id, req.user!, context);
    return sendSuccess(res, { message: 'Collection schedule deleted successfully' });
  },
};
