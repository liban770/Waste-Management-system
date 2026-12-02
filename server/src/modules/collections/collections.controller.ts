import type { Request, Response } from 'express';
import { sendCreated, sendSuccess } from '../../common/utils/apiResponse.js';
import { collectionsService } from './collections.service.js';
import type {
  CreateCollectionInput,
  UpdateCollectionInput,
  ApproveCollectionInput,
  ScheduleCollectionInput,
  AssignCollectionInput,
  StartCollectionInput,
  CompleteCollectionInput,
  CancelCollectionInput,
  FailCollectionInput,
  CollectionQuery,
} from './collections.schemas.js';

export const collectionsController = {
  async listCollections(req: Request, res: Response) {
    const query = (res.locals.validated?.query as CollectionQuery) ?? {};
    const result = await collectionsService.listCollections(query, req.user!);
    return sendSuccess(res, result);
  },

  async getSummary(req: Request, res: Response) {
    const orgId = typeof req.query.organizationId === 'string' ? req.query.organizationId : undefined;
    const summary = await collectionsService.getCollectionSummary(req.user!, orgId);
    return sendSuccess(res, summary);
  },

  async getCollection(req: Request, res: Response) {
    const id = req.params.id as string;
    const collection = await collectionsService.getCollectionById(id, req.user!);
    return sendSuccess(res, collection);
  },

  async createCollection(req: Request, res: Response) {
    const input = req.body as CreateCollectionInput;
    const context = { ipAddress: req.ip, userAgent: req.get('user-agent') };
    const created = await collectionsService.createCollection(input, req.user!, context);
    return sendCreated(res, created);
  },

  async updateCollection(req: Request, res: Response) {
    const id = req.params.id as string;
    const input = req.body as UpdateCollectionInput;
    const context = { ipAddress: req.ip, userAgent: req.get('user-agent') };
    const updated = await collectionsService.updateCollection(id, input, req.user!, context);
    return sendSuccess(res, updated);
  },

  async approveCollection(req: Request, res: Response) {
    const id = req.params.id as string;
    const input = (req.body as ApproveCollectionInput) ?? {};
    const context = { ipAddress: req.ip, userAgent: req.get('user-agent') };
    const updated = await collectionsService.approveCollection(id, input, req.user!, context);
    return sendSuccess(res, updated);
  },

  async scheduleCollection(req: Request, res: Response) {
    const id = req.params.id as string;
    const input = req.body as ScheduleCollectionInput;
    const context = { ipAddress: req.ip, userAgent: req.get('user-agent') };
    const updated = await collectionsService.scheduleCollection(id, input, req.user!, context);
    return sendSuccess(res, updated);
  },

  async assignCollection(req: Request, res: Response) {
    const id = req.params.id as string;
    const input = req.body as AssignCollectionInput;
    const context = { ipAddress: req.ip, userAgent: req.get('user-agent') };
    const updated = await collectionsService.assignCollection(id, input, req.user!, context);
    return sendSuccess(res, updated);
  },

  async startCollection(req: Request, res: Response) {
    const id = req.params.id as string;
    const input = (req.body as StartCollectionInput) ?? {};
    const context = { ipAddress: req.ip, userAgent: req.get('user-agent') };
    const updated = await collectionsService.startCollection(id, input, req.user!, context);
    return sendSuccess(res, updated);
  },

  async completeCollection(req: Request, res: Response) {
    const id = req.params.id as string;
    const input = req.body as CompleteCollectionInput;
    const context = { ipAddress: req.ip, userAgent: req.get('user-agent') };
    const updated = await collectionsService.completeCollection(id, input, req.user!, context);
    return sendSuccess(res, updated);
  },

  async cancelCollection(req: Request, res: Response) {
    const id = req.params.id as string;
    const input = req.body as CancelCollectionInput;
    const context = { ipAddress: req.ip, userAgent: req.get('user-agent') };
    const updated = await collectionsService.cancelCollection(id, input, req.user!, context);
    return sendSuccess(res, updated);
  },

  async failCollection(req: Request, res: Response) {
    const id = req.params.id as string;
    const input = req.body as FailCollectionInput;
    const context = { ipAddress: req.ip, userAgent: req.get('user-agent') };
    const updated = await collectionsService.failCollection(id, input, req.user!, context);
    return sendSuccess(res, updated);
  },

  async deleteCollection(req: Request, res: Response) {
    const id = req.params.id as string;
    const context = { ipAddress: req.ip, userAgent: req.get('user-agent') };
    await collectionsService.deleteCollection(id, req.user!, context);
    return sendSuccess(res, { message: 'Collection request deleted successfully' });
  },
};
