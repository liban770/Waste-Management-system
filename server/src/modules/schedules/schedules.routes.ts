import { Router } from 'express';
import { validate } from '../../common/middleware/validate.js';
import { authenticate, requirePermission } from '../../common/middleware/authenticate.js';
import { uuidParamSchema } from '../../common/validators/common.schemas.js';
import { schedulesController } from './schedules.controller.js';
import {
  createScheduleSchema,
  updateScheduleSchema,
  scheduleQuerySchema,
  calendarQuerySchema,
} from './schedules.schemas.js';

export const schedulesRouter = Router();

schedulesRouter.use(authenticate);

schedulesRouter.get('/', requirePermission('schedules:view'), validate({ query: scheduleQuerySchema }), schedulesController.listSchedules);
schedulesRouter.get('/calendar', requirePermission('schedules:view'), validate({ query: calendarQuerySchema }), schedulesController.getCalendar);
schedulesRouter.get('/:id', requirePermission('schedules:view'), validate({ params: uuidParamSchema }), schedulesController.getSchedule);
schedulesRouter.post('/', requirePermission('schedules:manage'), validate({ body: createScheduleSchema }), schedulesController.createSchedule);
schedulesRouter.patch('/:id', requirePermission('schedules:manage'), validate({ params: uuidParamSchema, body: updateScheduleSchema }), schedulesController.updateSchedule);
schedulesRouter.delete('/:id', requirePermission('schedules:manage'), validate({ params: uuidParamSchema }), schedulesController.deleteSchedule);
