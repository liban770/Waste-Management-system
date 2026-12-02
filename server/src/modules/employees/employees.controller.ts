import type { Request, Response } from 'express';
import { sendCreated, sendSuccess } from '../../common/utils/apiResponse.js';
import { employeesService } from './employees.service.js';
import type {
  CreateEmployeeInput,
  UpdateEmployeeInput,
  EmployeeQuery,
  CreateTeamInput,
  UpdateTeamInput,
  AddTeamMemberInput,
} from './employees.schemas.js';

export const employeesController = {
  async listEmployees(req: Request, res: Response) {
    const query = (res.locals.validated?.query as EmployeeQuery) ?? {};
    const employees = await employeesService.listEmployees(query, req.user!);
    return sendSuccess(res, employees);
  },

  async getSummary(req: Request, res: Response) {
    const orgId = typeof req.query.organizationId === 'string' ? req.query.organizationId : undefined;
    const summary = await employeesService.getWorkforceSummary(req.user!, orgId);
    return sendSuccess(res, summary);
  },

  async getEmployee(req: Request, res: Response) {
    const id = req.params.id as string;
    const employee = await employeesService.getEmployeeById(id, req.user!);
    return sendSuccess(res, employee);
  },

  async createEmployee(req: Request, res: Response) {
    const input = req.body as CreateEmployeeInput;
    const context = { ipAddress: req.ip, userAgent: req.get('user-agent') };
    const created = await employeesService.createEmployee(input, req.user!, context);
    return sendCreated(res, created);
  },

  async updateEmployee(req: Request, res: Response) {
    const id = req.params.id as string;
    const input = req.body as UpdateEmployeeInput;
    const context = { ipAddress: req.ip, userAgent: req.get('user-agent') };
    const updated = await employeesService.updateEmployee(id, input, req.user!, context);
    return sendSuccess(res, updated);
  },

  async deleteEmployee(req: Request, res: Response) {
    const id = req.params.id as string;
    const context = { ipAddress: req.ip, userAgent: req.get('user-agent') };
    await employeesService.deleteEmployee(id, req.user!, context);
    return sendSuccess(res, { message: 'Employee deleted successfully' });
  },

  // Teams
  async listTeams(req: Request, res: Response) {
    const orgId = typeof req.query.organizationId === 'string' ? req.query.organizationId : undefined;
    const teams = await employeesService.listTeams(req.user!, orgId);
    return sendSuccess(res, teams);
  },

  async createTeam(req: Request, res: Response) {
    const input = req.body as CreateTeamInput;
    const context = { ipAddress: req.ip, userAgent: req.get('user-agent') };
    const created = await employeesService.createTeam(input, req.user!, context);
    return sendCreated(res, created);
  },

  async updateTeam(req: Request, res: Response) {
    const teamId = req.params.teamId as string;
    const input = req.body as UpdateTeamInput;
    const context = { ipAddress: req.ip, userAgent: req.get('user-agent') };
    const updated = await employeesService.updateTeam(teamId, input, req.user!, context);
    return sendSuccess(res, updated);
  },

  async deleteTeam(req: Request, res: Response) {
    const teamId = req.params.teamId as string;
    const context = { ipAddress: req.ip, userAgent: req.get('user-agent') };
    await employeesService.deleteTeam(teamId, req.user!, context);
    return sendSuccess(res, { message: 'Collection team deleted successfully' });
  },

  async addTeamMember(req: Request, res: Response) {
    const teamId = req.params.teamId as string;
    const input = req.body as AddTeamMemberInput;
    const context = { ipAddress: req.ip, userAgent: req.get('user-agent') };
    const member = await employeesService.addTeamMember(teamId, input, req.user!, context);
    return sendCreated(res, member);
  },

  async removeTeamMember(req: Request, res: Response) {
    const teamId = req.params.teamId as string;
    const employeeId = req.params.employeeId as string;
    const context = { ipAddress: req.ip, userAgent: req.get('user-agent') };
    await employeesService.removeTeamMember(teamId, employeeId, req.user!, context);
    return sendSuccess(res, { message: 'Team member removed successfully' });
  },
};
