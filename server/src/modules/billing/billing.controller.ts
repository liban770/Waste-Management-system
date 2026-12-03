import type { Request, Response } from 'express';
import { sendCreated, sendSuccess } from '../../common/utils/apiResponse.js';
import { billingService } from './billing.service.js';
import type {
  CreateInvoiceInput,
  GenerateInvoiceFromContractInput,
  VoidInvoiceInput,
  RecordPaymentInput,
  RefundPaymentInput,
  InvoiceQuery,
  PaymentQuery,
} from './billing.schemas.js';

export const billingController = {
  async getSummary(req: Request, res: Response) {
    const orgId = typeof req.query.organizationId === 'string' ? req.query.organizationId : undefined;
    const summary = await billingService.getSummary(req.user!, orgId);
    return sendSuccess(res, summary);
  },

  async listInvoices(req: Request, res: Response) {
    const query = (res.locals.validated?.query as InvoiceQuery) ?? {};
    const invoices = await billingService.listInvoices(query, req.user!);
    return sendSuccess(res, invoices);
  },

  async getInvoice(req: Request, res: Response) {
    const id = req.params.id as string;
    const invoice = await billingService.getInvoiceById(id, req.user!);
    return sendSuccess(res, invoice);
  },

  async createInvoice(req: Request, res: Response) {
    const input = req.body as CreateInvoiceInput;
    const context = { ipAddress: req.ip, userAgent: req.get('user-agent') };
    const created = await billingService.createInvoice(input, req.user!, context);
    return sendCreated(res, created);
  },

  async generateFromContract(req: Request, res: Response) {
    const input = req.body as GenerateInvoiceFromContractInput;
    const context = { ipAddress: req.ip, userAgent: req.get('user-agent') };
    const created = await billingService.generateFromContract(input, req.user!, context);
    return sendCreated(res, created);
  },

  async issueInvoice(req: Request, res: Response) {
    const id = req.params.id as string;
    const context = { ipAddress: req.ip, userAgent: req.get('user-agent') };
    const updated = await billingService.issueInvoice(id, req.user!, context);
    return sendSuccess(res, updated);
  },

  async voidInvoice(req: Request, res: Response) {
    const id = req.params.id as string;
    const input = req.body as VoidInvoiceInput;
    const context = { ipAddress: req.ip, userAgent: req.get('user-agent') };
    const updated = await billingService.voidInvoice(id, input, req.user!, context);
    return sendSuccess(res, updated);
  },

  async deleteInvoice(req: Request, res: Response) {
    const id = req.params.id as string;
    const context = { ipAddress: req.ip, userAgent: req.get('user-agent') };
    await billingService.deleteInvoice(id, req.user!, context);
    return sendSuccess(res, { message: 'Invoice deleted successfully' });
  },

  async listPayments(req: Request, res: Response) {
    const query = (res.locals.validated?.query as PaymentQuery) ?? {};
    const payments = await billingService.listPayments(query, req.user!);
    return sendSuccess(res, payments);
  },

  async recordPayment(req: Request, res: Response) {
    const input = req.body as RecordPaymentInput;
    const context = { ipAddress: req.ip, userAgent: req.get('user-agent') };
    const created = await billingService.recordPayment(input, req.user!, context);
    return sendCreated(res, created);
  },

  async refundPayment(req: Request, res: Response) {
    const id = req.params.id as string;
    const input = req.body as RefundPaymentInput;
    const context = { ipAddress: req.ip, userAgent: req.get('user-agent') };
    const updated = await billingService.refundPayment(id, input, req.user!, context);
    return sendSuccess(res, updated);
  },

  async getCustomerStatement(req: Request, res: Response) {
    const id = req.params.id as string;
    const statement = await billingService.getCustomerStatement(id, req.user!);
    return sendSuccess(res, statement);
  },
};
