import type { Request, Response } from 'express';
import { sendCreated, sendSuccess } from '../../common/utils/apiResponse.js';
import { contractsService } from './contracts.service.js';
import type {
  CreateServicePlanInput,
  UpdateServicePlanInput,
  ServicePlanQuery,
  CreateContractInput,
  UpdateContractInput,
  ContractActionNoteInput,
  RenewContractInput,
  CancelContractInput,
  ContractQuery,
} from './contracts.schemas.js';

export const contractsController = {
  // Service Plans
  async listPlans(req: Request, res: Response) {
    const query = (res.locals.validated?.query as ServicePlanQuery) ?? {};
    const plans = await contractsService.listPlans(query, req.user!);
    return sendSuccess(res, plans);
  },

  async createPlan(req: Request, res: Response) {
    const input = req.body as CreateServicePlanInput;
    const context = { ipAddress: req.ip, userAgent: req.get('user-agent') };
    const created = await contractsService.createPlan(input, req.user!, context);
    return sendCreated(res, created);
  },

  async updatePlan(req: Request, res: Response) {
    const id = req.params.id as string;
    const input = req.body as UpdateServicePlanInput;
    const context = { ipAddress: req.ip, userAgent: req.get('user-agent') };
    const updated = await contractsService.updatePlan(id, input, req.user!, context);
    return sendSuccess(res, updated);
  },

  async deletePlan(req: Request, res: Response) {
    const id = req.params.id as string;
    const context = { ipAddress: req.ip, userAgent: req.get('user-agent') };
    await contractsService.deletePlan(id, req.user!, context);
    return sendSuccess(res, { message: 'Service plan deleted successfully' });
  },

  // Customer Contracts & Subscriptions
  async listContracts(req: Request, res: Response) {
    const query = (res.locals.validated?.query as ContractQuery) ?? {};
    const contracts = await contractsService.listContracts(query, req.user!);
    return sendSuccess(res, contracts);
  },

  async getSummary(req: Request, res: Response) {
    const orgId = typeof req.query.organizationId === 'string' ? req.query.organizationId : undefined;
    const summary = await contractsService.getSummary(req.user!, orgId);
    return sendSuccess(res, summary);
  },

  async getContract(req: Request, res: Response) {
    const id = req.params.id as string;
    const contract = await contractsService.getContractById(id, req.user!);
    return sendSuccess(res, contract);
  },

  async createContract(req: Request, res: Response) {
    const input = req.body as CreateContractInput;
    const context = { ipAddress: req.ip, userAgent: req.get('user-agent') };
    const created = await contractsService.createContract(input, req.user!, context);
    return sendCreated(res, created);
  },

  async updateContract(req: Request, res: Response) {
    const id = req.params.id as string;
    const input = req.body as UpdateContractInput;
    const context = { ipAddress: req.ip, userAgent: req.get('user-agent') };
    const updated = await contractsService.updateContract(id, input, req.user!, context);
    return sendSuccess(res, updated);
  },

  async activateContract(req: Request, res: Response) {
    const id = req.params.id as string;
    const input = req.body as ContractActionNoteInput;
    const context = { ipAddress: req.ip, userAgent: req.get('user-agent') };
    const updated = await contractsService.activateContract(id, input, req.user!, context);
    return sendSuccess(res, updated);
  },

  async pauseContract(req: Request, res: Response) {
    const id = req.params.id as string;
    const input = req.body as ContractActionNoteInput;
    const context = { ipAddress: req.ip, userAgent: req.get('user-agent') };
    const updated = await contractsService.pauseContract(id, input, req.user!, context);
    return sendSuccess(res, updated);
  },

  async resumeContract(req: Request, res: Response) {
    const id = req.params.id as string;
    const input = req.body as ContractActionNoteInput;
    const context = { ipAddress: req.ip, userAgent: req.get('user-agent') };
    const updated = await contractsService.resumeContract(id, input, req.user!, context);
    return sendSuccess(res, updated);
  },

  async renewContract(req: Request, res: Response) {
    const id = req.params.id as string;
    const input = req.body as RenewContractInput;
    const context = { ipAddress: req.ip, userAgent: req.get('user-agent') };
    const updated = await contractsService.renewContract(id, input, req.user!, context);
    return sendSuccess(res, updated);
  },

  async cancelContract(req: Request, res: Response) {
    const id = req.params.id as string;
    const input = req.body as CancelContractInput;
    const context = { ipAddress: req.ip, userAgent: req.get('user-agent') };
    const updated = await contractsService.cancelContract(id, input, req.user!, context);
    return sendSuccess(res, updated);
  },

  async deleteContract(req: Request, res: Response) {
    const id = req.params.id as string;
    const context = { ipAddress: req.ip, userAgent: req.get('user-agent') };
    await contractsService.deleteContract(id, req.user!, context);
    return sendSuccess(res, { message: 'Contract deleted successfully' });
  },
};
