import { z } from 'zod';

export const customerTypeEnum = z.enum(['RESIDENTIAL', 'COMMERCIAL', 'INDUSTRIAL', 'INSTITUTIONAL']);
export const customerStatusEnum = z.enum(['ACTIVE', 'INACTIVE', 'SUSPENDED']);

export const addressSchema = z.object({
  label: z.string().min(2).max(100).default('Primary Address'),
  addressLine1: z.string().min(3).max(255),
  addressLine2: z.string().max(255).optional(),
  neighborhoodId: z.string().uuid().optional(),
  serviceAreaId: z.string().uuid().optional(),
  latitude: z.number().min(-90).max(90).optional(),
  longitude: z.number().min(-180).max(180).optional(),
  isPrimary: z.boolean().default(true),
});

export const createCustomerSchema = z.object({
  name: z.string().min(2).max(150),
  customerNumber: z.string().min(2).max(50).toUpperCase(),
  type: customerTypeEnum.default('RESIDENTIAL'),
  status: customerStatusEnum.default('ACTIVE'),
  contactPerson: z.string().max(120).optional(),
  email: z.string().email().optional().or(z.literal('')),
  phone: z.string().min(5).max(50),
  notes: z.string().optional(),
  address: addressSchema.optional(),
});

export const updateCustomerSchema = z.object({
  name: z.string().min(2).max(150).optional(),
  type: customerTypeEnum.optional(),
  status: customerStatusEnum.optional(),
  contactPerson: z.string().max(120).nullable().optional(),
  email: z.string().email().nullable().optional().or(z.literal('')),
  phone: z.string().min(5).max(50).optional(),
  notes: z.string().nullable().optional(),
});

export const createAddressSchema = addressSchema;

export const updateAddressSchema = z.object({
  label: z.string().min(2).max(100).optional(),
  addressLine1: z.string().min(3).max(255).optional(),
  addressLine2: z.string().max(255).nullable().optional(),
  neighborhoodId: z.string().uuid().nullable().optional(),
  serviceAreaId: z.string().uuid().nullable().optional(),
  latitude: z.number().min(-90).max(90).nullable().optional(),
  longitude: z.number().min(-180).max(180).nullable().optional(),
  isPrimary: z.boolean().optional(),
});

export const customerQuerySchema = z.object({
  search: z.string().optional(),
  type: customerTypeEnum.optional(),
  status: customerStatusEnum.optional(),
  serviceAreaId: z.string().uuid().optional(),
  organizationId: z.string().uuid().optional(),
  page: z.coerce.number().int().positive().default(1).optional(),
  pageSize: z.coerce.number().int().positive().max(100).default(20).optional(),
});

export const customerAddressParamsSchema = z.object({
  id: z.string().uuid('Invalid customer ID'),
  addressId: z.string().uuid('Invalid address ID'),
});

export type CreateCustomerInput = z.infer<typeof createCustomerSchema>;
export type UpdateCustomerInput = z.infer<typeof updateCustomerSchema>;
export type CreateAddressInput = z.infer<typeof createAddressSchema>;
export type UpdateAddressInput = z.infer<typeof updateAddressSchema>;
export type CustomerQuery = z.infer<typeof customerQuerySchema>;
