import { z } from 'zod';

export const billingCycleEnum = z.enum([
  'WEEKLY',
  'MONTHLY',
  'QUARTERLY',
  'SEMI_ANNUAL',
  'ANNUAL',
  'ONE_TIME',
]);

export const pickupFrequencyEnum = z.enum([
  'DAILY',
  'TWICE_WEEKLY',
  'WEEKLY',
  'BIWEEKLY',
  'MONTHLY',
  'ON_DEMAND',
]);

export const contractStatusEnum = z.enum([
  'DRAFT',
  'ACTIVE',
  'PAUSED',
  'EXPIRED',
  'CANCELLED',
  'TERMINATED',
]);

export const customerTypeEnum = z.enum([
  'RESIDENTIAL',
  'COMMERCIAL',
  'INDUSTRIAL',
  'INSTITUTIONAL',
]);

export const createServicePlanSchema = z.object({
  planCode: z.string().trim().min(2).max(50).toUpperCase().optional(),
  name: z.string().trim().min(2).max(150),
  description: z.string().trim().max(2000).optional(),
  targetCustomerType: customerTypeEnum.default('COMMERCIAL'),
  wasteCategoryId: z.string().uuid().optional().nullable(),
  pickupFrequency: pickupFrequencyEnum.default('WEEKLY'),
  pickupsPerPeriod: z.number().int().min(1).max(366).default(4),
  includedWeightKg: z.number().min(0).optional().nullable(),
  billingCycle: billingCycleEnum.default('MONTHLY'),
  priceUsd: z.number().min(0),
  overageRatePerKg: z.number().min(0).default(0),
  currency: z.string().trim().min(3).max(10).toUpperCase().default('USD'),
  isActive: z.boolean().default(true),
  organizationId: z.string().uuid().optional(),
});

export const updateServicePlanSchema = z.object({
  name: z.string().trim().min(2).max(150).optional(),
  description: z.string().trim().max(2000).nullable().optional(),
  targetCustomerType: customerTypeEnum.optional(),
  wasteCategoryId: z.string().uuid().nullable().optional(),
  pickupFrequency: pickupFrequencyEnum.optional(),
  pickupsPerPeriod: z.number().int().min(1).max(366).optional(),
  includedWeightKg: z.number().min(0).nullable().optional(),
  billingCycle: billingCycleEnum.optional(),
  priceUsd: z.number().min(0).optional(),
  overageRatePerKg: z.number().min(0).optional(),
  isActive: z.boolean().optional(),
});

export const servicePlanQuerySchema = z.object({
  search: z.string().trim().optional(),
  isActive: z
    .enum(['true', 'false'])
    .transform((v) => v === 'true')
    .optional(),
  targetCustomerType: customerTypeEnum.optional(),
  billingCycle: billingCycleEnum.optional(),
  organizationId: z.string().uuid().optional(),
});

export const createContractSchema = z.object({
  contractNumber: z.string().trim().min(2).max(50).toUpperCase().optional(),
  customerId: z.string().uuid(),
  servicePlanId: z.string().uuid().optional().nullable(),
  serviceAreaId: z.string().uuid().optional().nullable(),
  title: z.string().trim().min(3).max(200),
  status: z.enum(['DRAFT', 'ACTIVE']).default('ACTIVE'),
  billingCycle: billingCycleEnum.optional(),
  pickupFrequency: pickupFrequencyEnum.optional(),
  cyclePriceUsd: z.number().min(0).optional(),
  currency: z.string().trim().min(3).max(10).toUpperCase().optional(),
  startDate: z.string().datetime().or(z.string().regex(/^\d{4}-\d{2}-\d{2}$/)),
  endDate: z.string().datetime().or(z.string().regex(/^\d{4}-\d{2}-\d{2}$/)).optional().nullable(),
  autoRenew: z.boolean().default(true),
  slaResponseHours: z.number().int().min(1).max(720).optional().nullable(),
  termsAndConditions: z.string().trim().max(5000).optional(),
  notes: z.string().trim().max(2000).optional(),
  organizationId: z.string().uuid().optional(),
});

export const updateContractSchema = z.object({
  title: z.string().trim().min(3).max(200).optional(),
  servicePlanId: z.string().uuid().nullable().optional(),
  serviceAreaId: z.string().uuid().nullable().optional(),
  billingCycle: billingCycleEnum.optional(),
  pickupFrequency: pickupFrequencyEnum.optional(),
  cyclePriceUsd: z.number().min(0).optional(),
  endDate: z.string().datetime().or(z.string().regex(/^\d{4}-\d{2}-\d{2}$/)).nullable().optional(),
  autoRenew: z.boolean().optional(),
  slaResponseHours: z.number().int().min(1).max(720).nullable().optional(),
  termsAndConditions: z.string().trim().max(5000).nullable().optional(),
  notes: z.string().trim().max(2000).nullable().optional(),
});

export const contractActionNoteSchema = z.object({
  notes: z.string().trim().max(1000).optional(),
});

export const renewContractSchema = z.object({
  extensionMonths: z.number().int().min(1).max(120).default(12),
  newCyclePriceUsd: z.number().min(0).optional(),
  newBillingCycle: billingCycleEnum.optional(),
  servicePlanId: z.string().uuid().optional().nullable(),
  autoRenew: z.boolean().optional(),
  notes: z.string().trim().max(1000).optional(),
});

export const cancelContractSchema = z.object({
  reason: z.string().trim().min(3).max(1000),
  terminate: z.boolean().default(false),
});

export const contractQuerySchema = z.object({
  search: z.string().trim().optional(),
  status: contractStatusEnum.optional(),
  customerId: z.string().uuid().optional(),
  servicePlanId: z.string().uuid().optional(),
  billingCycle: billingCycleEnum.optional(),
  expiringSoon: z
    .enum(['true', 'false'])
    .transform((v) => v === 'true')
    .optional(),
  organizationId: z.string().uuid().optional(),
});

export type BillingCycle = z.infer<typeof billingCycleEnum>;
export type PickupFrequency = z.infer<typeof pickupFrequencyEnum>;
export type ContractStatus = z.infer<typeof contractStatusEnum>;
export type CreateServicePlanInput = z.infer<typeof createServicePlanSchema>;
export type UpdateServicePlanInput = z.infer<typeof updateServicePlanSchema>;
export type ServicePlanQuery = z.infer<typeof servicePlanQuerySchema>;
export type CreateContractInput = z.infer<typeof createContractSchema>;
export type UpdateContractInput = z.infer<typeof updateContractSchema>;
export type ContractActionNoteInput = z.infer<typeof contractActionNoteSchema>;
export type RenewContractInput = z.infer<typeof renewContractSchema>;
export type CancelContractInput = z.infer<typeof cancelContractSchema>;
export type ContractQuery = z.infer<typeof contractQuerySchema>;
