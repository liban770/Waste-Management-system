import { Router } from 'express';
import { validate } from '../../common/middleware/validate.js';
import { authenticate, requirePermission } from '../../common/middleware/authenticate.js';
import { uuidParamSchema } from '../../common/validators/common.schemas.js';
import { employeesController } from './employees.controller.js';
import {
  createEmployeeSchema,
  updateEmployeeSchema,
  employeeQuerySchema,
  createTeamSchema,
  updateTeamSchema,
  addTeamMemberSchema,
  teamIdParamSchema,
  teamMemberParamsSchema,
} from './employees.schemas.js';

export const employeesRouter = Router();

employeesRouter.use(authenticate);

// Collection Teams (registered before /:id to avoid UUID path collision)
employeesRouter.get('/teams', requirePermission('employees:view'), employeesController.listTeams);
employeesRouter.post('/teams', requirePermission('employees:manage'), validate({ body: createTeamSchema }), employeesController.createTeam);
employeesRouter.patch('/teams/:teamId', requirePermission('employees:manage'), validate({ params: teamIdParamSchema, body: updateTeamSchema }), employeesController.updateTeam);
employeesRouter.delete('/teams/:teamId', requirePermission('employees:manage'), validate({ params: teamIdParamSchema }), employeesController.deleteTeam);
employeesRouter.post('/teams/:teamId/members', requirePermission('employees:manage'), validate({ params: teamIdParamSchema, body: addTeamMemberSchema }), employeesController.addTeamMember);
employeesRouter.delete('/teams/:teamId/members/:employeeId', requirePermission('employees:manage'), validate({ params: teamMemberParamsSchema }), employeesController.removeTeamMember);

// Employees
employeesRouter.get('/', requirePermission('employees:view'), validate({ query: employeeQuerySchema }), employeesController.listEmployees);
employeesRouter.get('/summary', requirePermission('employees:view'), employeesController.getSummary);
employeesRouter.get('/:id', requirePermission('employees:view'), validate({ params: uuidParamSchema }), employeesController.getEmployee);
employeesRouter.post('/', requirePermission('employees:manage'), validate({ body: createEmployeeSchema }), employeesController.createEmployee);
employeesRouter.patch('/:id', requirePermission('employees:manage'), validate({ params: uuidParamSchema, body: updateEmployeeSchema }), employeesController.updateEmployee);
employeesRouter.delete('/:id', requirePermission('employees:manage'), validate({ params: uuidParamSchema }), employeesController.deleteEmployee);
