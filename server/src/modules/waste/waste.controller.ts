import type { Request, Response } from 'express';
import { sendCreated, sendSuccess } from '../../common/utils/apiResponse.js';
import { wasteService } from './waste.service.js';
import type {
  CreateWasteCategoryInput,
  UpdateWasteCategoryInput,
  WasteCategoryQuery,
  CreateWasteTypeInput,
  UpdateWasteTypeInput,
  WasteTypeQuery,
  CreateWasteRecordInput,
  UpdateWasteRecordInput,
  WasteRecordQuery,
  WasteReportQuery,
} from './waste.schemas.js';

export const wasteController = {
  // Categories
  async listCategories(req: Request, res: Response) {
    const query = (res.locals.validated?.query as WasteCategoryQuery) ?? {};
    const categories = await wasteService.listCategories(query, req.user!);
    return sendSuccess(res, categories);
  },

  async createCategory(req: Request, res: Response) {
    const input = req.body as CreateWasteCategoryInput;
    const context = { ipAddress: req.ip, userAgent: req.get('user-agent') };
    const category = await wasteService.createCategory(input, req.user!, context);
    return sendCreated(res, category);
  },

  async updateCategory(req: Request, res: Response) {
    const id = req.params.id as string;
    const input = req.body as UpdateWasteCategoryInput;
    const context = { ipAddress: req.ip, userAgent: req.get('user-agent') };
    const category = await wasteService.updateCategory(id, input, req.user!, context);
    return sendSuccess(res, category);
  },

  async deleteCategory(req: Request, res: Response) {
    const id = req.params.id as string;
    const context = { ipAddress: req.ip, userAgent: req.get('user-agent') };
    await wasteService.deleteCategory(id, req.user!, context);
    return sendSuccess(res, { message: 'Waste category deleted successfully' });
  },

  // Waste Types
  async listWasteTypes(req: Request, res: Response) {
    const query = (res.locals.validated?.query as WasteTypeQuery) ?? {};
    const wasteTypes = await wasteService.listWasteTypes(query, req.user!);
    return sendSuccess(res, wasteTypes);
  },

  async createWasteType(req: Request, res: Response) {
    const input = req.body as CreateWasteTypeInput;
    const context = { ipAddress: req.ip, userAgent: req.get('user-agent') };
    const wasteType = await wasteService.createWasteType(input, req.user!, context);
    return sendCreated(res, wasteType);
  },

  async updateWasteType(req: Request, res: Response) {
    const id = req.params.id as string;
    const input = req.body as UpdateWasteTypeInput;
    const context = { ipAddress: req.ip, userAgent: req.get('user-agent') };
    const wasteType = await wasteService.updateWasteType(id, input, req.user!, context);
    return sendSuccess(res, wasteType);
  },

  async deleteWasteType(req: Request, res: Response) {
    const id = req.params.id as string;
    const context = { ipAddress: req.ip, userAgent: req.get('user-agent') };
    await wasteService.deleteWasteType(id, req.user!, context);
    return sendSuccess(res, { message: 'Waste type deleted successfully' });
  },

  // Waste Records
  async listWasteRecords(req: Request, res: Response) {
    const query = (res.locals.validated?.query as WasteRecordQuery) ?? {};
    const result = await wasteService.listWasteRecords(query, req.user!);
    return sendSuccess(res, result);
  },

  async getWasteRecord(req: Request, res: Response) {
    const id = req.params.id as string;
    const record = await wasteService.getWasteRecordById(id, req.user!);
    return sendSuccess(res, record);
  },

  async createWasteRecord(req: Request, res: Response) {
    const input = req.body as CreateWasteRecordInput;
    const context = { ipAddress: req.ip, userAgent: req.get('user-agent') };
    const record = await wasteService.createWasteRecord(input, req.user!, context);
    return sendCreated(res, record);
  },

  async updateWasteRecord(req: Request, res: Response) {
    const id = req.params.id as string;
    const input = req.body as UpdateWasteRecordInput;
    const context = { ipAddress: req.ip, userAgent: req.get('user-agent') };
    const record = await wasteService.updateWasteRecord(id, input, req.user!, context);
    return sendSuccess(res, record);
  },

  async deleteWasteRecord(req: Request, res: Response) {
    const id = req.params.id as string;
    const context = { ipAddress: req.ip, userAgent: req.get('user-agent') };
    await wasteService.deleteWasteRecord(id, req.user!, context);
    return sendSuccess(res, { message: 'Waste record deleted successfully' });
  },

  // Waste Reports Summary
  async getReportSummary(req: Request, res: Response) {
    const query = (res.locals.validated?.query as WasteReportQuery) ?? {};
    const summary = await wasteService.getWasteReportSummary(query, req.user!);
    return sendSuccess(res, summary);
  },
};
