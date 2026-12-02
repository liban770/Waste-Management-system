import type { Request, Response } from 'express';
import { sendCreated, sendSuccess } from '../../common/utils/apiResponse.js';
import { assignmentsService } from './assignments.service.js';
import type {
  CreateAssignmentInput,
  UpdateAssignmentInput,
  AssignmentActionNotesInput,
  AssignmentQuery,
} from './assignments.schemas.js';

export const assignmentsController = {
  async listAssignments(req: Request, res: Response) {
    const query = (res.locals.validated?.query as AssignmentQuery) ?? {};
    const list = await assignmentsService.listAssignments(query, req.user!);
    return sendSuccess(res, list);
  },

  async getSummary(req: Request, res: Response) {
    const orgId = typeof req.query.organizationId === 'string' ? req.query.organizationId : undefined;
    const summary = await assignmentsService.getSummary(req.user!, orgId);
    return sendSuccess(res, summary);
  },

  async getAssignment(req: Request, res: Response) {
    const id = req.params.id as string;
    const item = await assignmentsService.getAssignmentById(id, req.user!);
    return sendSuccess(res, item);
  },

  async createAssignment(req: Request, res: Response) {
    const input = req.body as CreateAssignmentInput;
    const context = { ipAddress: req.ip, userAgent: req.get('user-agent') };
    const created = await assignmentsService.createAssignment(input, req.user!, context);
    return sendCreated(res, created);
  },

  async updateAssignment(req: Request, res: Response) {
    const id = req.params.id as string;
    const input = req.body as UpdateAssignmentInput;
    const context = { ipAddress: req.ip, userAgent: req.get('user-agent') };
    const updated = await assignmentsService.updateAssignment(id, input, req.user!, context);
    return sendSuccess(res, updated);
  },

  async dispatchAssignment(req: Request, res: Response) {
    const id = req.params.id as string;
    const input = (req.body as AssignmentActionNotesInput) ?? {};
    const context = { ipAddress: req.ip, userAgent: req.get('user-agent') };
    const updated = await assignmentsService.dispatchAssignment(id, input, req.user!, context);
    return sendSuccess(res, updated);
  },

  async startAssignment(req: Request, res: Response) {
    const id = req.params.id as string;
    const input = (req.body as AssignmentActionNotesInput) ?? {};
    const context = { ipAddress: req.ip, userAgent: req.get('user-agent') };
    const updated = await assignmentsService.startAssignment(id, input, req.user!, context);
    return sendSuccess(res, updated);
  },

  async completeAssignment(req: Request, res: Response) {
    const id = req.params.id as string;
    const input = (req.body as AssignmentActionNotesInput) ?? {};
    const context = { ipAddress: req.ip, userAgent: req.get('user-agent') };
    const updated = await assignmentsService.completeAssignment(id, input, req.user!, context);
    return sendSuccess(res, updated);
  },

  async cancelAssignment(req: Request, res: Response) {
    const id = req.params.id as string;
    const input = (req.body as AssignmentActionNotesInput) ?? {};
    const context = { ipAddress: req.ip, userAgent: req.get('user-agent') };
    const updated = await assignmentsService.cancelAssignment(id, input, req.user!, context);
    return sendSuccess(res, updated);
  },

  async deleteAssignment(req: Request, res: Response) {
    const id = req.params.id as string;
    const context = { ipAddress: req.ip, userAgent: req.get('user-agent') };
    await assignmentsService.deleteAssignment(id, req.user!, context);
    return sendSuccess(res, { message: 'Operational assignment deleted successfully' });
  },
};
