import { Router } from 'express';
import { validate } from '../../common/middleware/validate.js';
import { authenticate, requirePermission } from '../../common/middleware/authenticate.js';
import { uuidParamSchema } from '../../common/validators/common.schemas.js';
import { billingController } from './billing.controller.js';
import {
  createInvoiceSchema,
  generateInvoiceFromContractSchema,
  voidInvoiceSchema,
  recordPaymentSchema,
  refundPaymentSchema,
  invoiceQuerySchema,
  paymentQuerySchema,
} from './billing.schemas.js';

export const billingRouter = Router();

billingRouter.use(authenticate);

// Summary
billingRouter.get('/summary', requirePermission('billing:view'), billingController.getSummary);

// Invoices
billingRouter.get(
  '/invoices',
  requirePermission('billing:view'),
  validate({ query: invoiceQuerySchema }),
  billingController.listInvoices
);
billingRouter.post(
  '/invoices/generate-from-contract',
  requirePermission('billing:manage'),
  validate({ body: generateInvoiceFromContractSchema }),
  billingController.generateFromContract
);
billingRouter.get(
  '/invoices/:id',
  requirePermission('billing:view'),
  validate({ params: uuidParamSchema }),
  billingController.getInvoice
);
billingRouter.post(
  '/invoices',
  requirePermission('billing:manage'),
  validate({ body: createInvoiceSchema }),
  billingController.createInvoice
);
billingRouter.post(
  '/invoices/:id/issue',
  requirePermission('billing:manage'),
  validate({ params: uuidParamSchema }),
  billingController.issueInvoice
);
billingRouter.post(
  '/invoices/:id/void',
  requirePermission('billing:manage'),
  validate({ params: uuidParamSchema, body: voidInvoiceSchema }),
  billingController.voidInvoice
);
billingRouter.delete(
  '/invoices/:id',
  requirePermission('billing:manage'),
  validate({ params: uuidParamSchema }),
  billingController.deleteInvoice
);

// Payments & Receipts
billingRouter.get(
  '/payments',
  requirePermission('billing:view'),
  validate({ query: paymentQuerySchema }),
  billingController.listPayments
);
billingRouter.post(
  '/payments',
  requirePermission('billing:manage'),
  validate({ body: recordPaymentSchema }),
  billingController.recordPayment
);
billingRouter.post(
  '/payments/:id/refund',
  requirePermission('billing:manage'),
  validate({ params: uuidParamSchema, body: refundPaymentSchema }),
  billingController.refundPayment
);

// Customer Account Statement
billingRouter.get(
  '/customers/:id/statement',
  requirePermission('billing:view'),
  validate({ params: uuidParamSchema }),
  billingController.getCustomerStatement
);
