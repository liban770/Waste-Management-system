import { z } from 'zod';

export const invoiceStatusEnum = z.enum([
  'DRAFT',
  'ISSUED',
  'PARTIALLY_PAID',
  'PAID',
  'OVERDUE',
  'VOID',
  'CANCELLED',
]);

export const paymentMethodEnum = z.enum([
  'CASH',
  'BANK_TRANSFER',
  'MOBILE_MONEY',
  'CREDIT_CARD',
  'CHEQUE',
  'ONLINE_PORTAL',
]);

export const paymentStatusEnum = z.enum(['COMPLETED', 'PENDING', 'FAILED', 'REFUNDED']);

const dateStringSchema = z.string().datetime().or(z.string().regex(/^\d{4}-\d{2}-\d{2}$/));

export const invoiceLineItemInputSchema = z.object({
  description: z.string().trim().min(2).max(255),
  quantity: z.number().positive(),
  unit: z.string().trim().min(1).max(40).default('SERVICE'),
  unitPriceUsd: z.number().min(0),
});

export const createInvoiceSchema = z.object({
  invoiceNumber: z.string().trim().min(2).max(50).toUpperCase().optional(),
  customerId: z.string().uuid(),
  contractId: z.string().uuid().optional().nullable(),
  status: z.enum(['DRAFT', 'ISSUED']).default('ISSUED'),
  billingPeriodStart: dateStringSchema.optional().nullable(),
  billingPeriodEnd: dateStringSchema.optional().nullable(),
  issueDate: dateStringSchema.optional(),
  dueDate: dateStringSchema,
  taxRatePercent: z.number().min(0).max(100).default(0),
  discountUsd: z.number().min(0).default(0),
  currency: z.string().trim().min(3).max(10).toUpperCase().default('USD'),
  notes: z.string().trim().max(2000).optional(),
  items: z.array(invoiceLineItemInputSchema).min(1),
  organizationId: z.string().uuid().optional(),
});

export const generateInvoiceFromContractSchema = z.object({
  contractId: z.string().uuid(),
  invoiceNumber: z.string().trim().min(2).max(50).toUpperCase().optional(),
  status: z.enum(['DRAFT', 'ISSUED']).default('ISSUED'),
  billingPeriodStart: dateStringSchema.optional().nullable(),
  billingPeriodEnd: dateStringSchema.optional().nullable(),
  dueDate: dateStringSchema.optional(),
  taxRatePercent: z.number().min(0).max(100).default(0),
  discountUsd: z.number().min(0).default(0),
  extraItems: z.array(invoiceLineItemInputSchema).optional().default([]),
  notes: z.string().trim().max(2000).optional(),
});

export const voidInvoiceSchema = z.object({
  reason: z.string().trim().min(3).max(1000),
});

export const recordPaymentSchema = z.object({
  receiptNumber: z.string().trim().min(2).max(50).toUpperCase().optional(),
  invoiceId: z.string().uuid(),
  amountUsd: z.number().positive(),
  paymentMethod: paymentMethodEnum.default('BANK_TRANSFER'),
  referenceNumber: z.string().trim().max(120).optional(),
  paidAt: dateStringSchema.optional(),
  notes: z.string().trim().max(1000).optional(),
});

export const refundPaymentSchema = z.object({
  reason: z.string().trim().min(3).max(1000).optional(),
});

export const invoiceQuerySchema = z.object({
  search: z.string().trim().optional(),
  status: invoiceStatusEnum.optional(),
  customerId: z.string().uuid().optional(),
  contractId: z.string().uuid().optional(),
  overdueOnly: z
    .enum(['true', 'false'])
    .transform((v) => v === 'true')
    .optional(),
  organizationId: z.string().uuid().optional(),
});

export const paymentQuerySchema = z.object({
  search: z.string().trim().optional(),
  invoiceId: z.string().uuid().optional(),
  customerId: z.string().uuid().optional(),
  paymentMethod: paymentMethodEnum.optional(),
  status: paymentStatusEnum.optional(),
  organizationId: z.string().uuid().optional(),
});

export type InvoiceStatus = z.infer<typeof invoiceStatusEnum>;
export type PaymentMethod = z.infer<typeof paymentMethodEnum>;
export type PaymentStatus = z.infer<typeof paymentStatusEnum>;
export type InvoiceLineItemInput = z.infer<typeof invoiceLineItemInputSchema>;
export type CreateInvoiceInput = z.infer<typeof createInvoiceSchema>;
export type GenerateInvoiceFromContractInput = z.infer<typeof generateInvoiceFromContractSchema>;
export type VoidInvoiceInput = z.infer<typeof voidInvoiceSchema>;
export type RecordPaymentInput = z.infer<typeof recordPaymentSchema>;
export type RefundPaymentInput = z.infer<typeof refundPaymentSchema>;
export type InvoiceQuery = z.infer<typeof invoiceQuerySchema>;
export type PaymentQuery = z.infer<typeof paymentQuerySchema>;
