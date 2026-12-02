import { z } from 'zod';
import { paginationQuerySchema } from '../../common/validators/common.schemas.js';

export const organizationQuerySchema = paginationQuerySchema.extend({
  type: z.enum(['MUNICIPALITY', 'PRIVATE_COMPANY']).optional(),
  status: z.enum(['PENDING', 'ACTIVE', 'SUSPENDED', 'REJECTED']).optional(),
});

export const updateOrganizationStatusSchema = z.object({
  status: z.enum(['ACTIVE', 'SUSPENDED', 'REJECTED']),
  rejectionReason: z.string().trim().max(500).optional(),
});

export const updateOrganizationSchema = z.object({
  name: z.string().trim().min(2).max(200).optional(),
  phone: z.string().trim().min(5).max(50).optional(),
  email: z.string().trim().email().max(254).optional(),
  address: z.string().trim().max(500).optional(),
  city: z.string().trim().max(100).optional(),
  country: z.string().trim().max(100).optional(),
  taxNumber: z.string().trim().max(100).optional(),
});

export type OrganizationQuery = z.infer<typeof organizationQuerySchema>;
export type UpdateOrganizationStatusInput = z.infer<typeof updateOrganizationStatusSchema>;
export type UpdateOrganizationInput = z.infer<typeof updateOrganizationSchema>;
