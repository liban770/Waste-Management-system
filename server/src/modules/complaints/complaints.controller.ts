import type { Request, Response } from 'express';
import { sendCreated, sendSuccess } from '../../common/utils/apiResponse.js';
import { complaintsService } from './complaints.service.js';
import type {
  CreateComplaintInput,
  UpdateComplaintInput,
  AssignComplaintInput,
  TransitionComplaintStatusInput,
  AddComplaintCommentInput,
  ComplaintQuery,
} from './complaints.schemas.js';

export const complaintsController = {
  async listComplaints(req: Request, res: Response) {
    const query = (res.locals.validated?.query as ComplaintQuery) ?? {};
    const items = await complaintsService.listComplaints(query, req.user!);
    return sendSuccess(res, items);
  },

  async getSummary(req: Request, res: Response) {
    const orgId = typeof req.query.organizationId === 'string' ? req.query.organizationId : undefined;
    const summary = await complaintsService.getSummary(req.user!, orgId);
    return sendSuccess(res, summary);
  },

  async getComplaint(req: Request, res: Response) {
    const id = req.params.id as string;
    const item = await complaintsService.getComplaintById(id, req.user!);
    return sendSuccess(res, item);
  },

  async createComplaint(req: Request, res: Response) {
    const input = req.body as CreateComplaintInput;
    const context = { ipAddress: req.ip, userAgent: req.get('user-agent') };
    const created = await complaintsService.createComplaint(input, req.user!, context);
    return sendCreated(res, created);
  },

  async updateComplaint(req: Request, res: Response) {
    const id = req.params.id as string;
    const input = req.body as UpdateComplaintInput;
    const context = { ipAddress: req.ip, userAgent: req.get('user-agent') };
    const updated = await complaintsService.updateComplaint(id, input, req.user!, context);
    return sendSuccess(res, updated);
  },

  async assignComplaint(req: Request, res: Response) {
    const id = req.params.id as string;
    const input = req.body as AssignComplaintInput;
    const context = { ipAddress: req.ip, userAgent: req.get('user-agent') };
    const updated = await complaintsService.assignComplaint(id, input, req.user!, context);
    return sendSuccess(res, updated);
  },

  async transitionStatus(req: Request, res: Response) {
    const id = req.params.id as string;
    const input = req.body as TransitionComplaintStatusInput;
    const context = { ipAddress: req.ip, userAgent: req.get('user-agent') };
    const updated = await complaintsService.transitionStatus(id, input, req.user!, context);
    return sendSuccess(res, updated);
  },

  async addComment(req: Request, res: Response) {
    const id = req.params.id as string;
    const input = req.body as AddComplaintCommentInput;
    const context = { ipAddress: req.ip, userAgent: req.get('user-agent') };
    const comment = await complaintsService.addComment(id, input, req.user!, context);
    return sendCreated(res, comment);
  },

  async deleteComplaint(req: Request, res: Response) {
    const id = req.params.id as string;
    const context = { ipAddress: req.ip, userAgent: req.get('user-agent') };
    await complaintsService.deleteComplaint(id, req.user!, context);
    return sendSuccess(res, { message: 'Complaint deleted successfully' });
  },
};
