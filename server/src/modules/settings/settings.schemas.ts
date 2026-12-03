import { z } from 'zod';

export const updateOrganizationProfileSchema = z.object({
  name: z.string().trim().min(2).max(200).optional(),
  taxNumber: z.string().trim().max(100).nullable().optional(),
  email: z.string().trim().email().max(254).optional(),
  phone: z.string().trim().min(4).max(50).optional(),
  address: z.string().trim().max(500).nullable().optional(),
  city: z.string().trim().max(100).nullable().optional(),
  country: z.string().trim().max(100).nullable().optional(),
});

export const upsertSystemSettingSchema = z.object({
  value: z.unknown(),
  description: z.string().trim().max(500).optional(),
  isPublic: z.boolean().default(false),
});

export const settingKeyParamSchema = z.object({
  key: z.string().trim().min(2).max(120).regex(/^[a-z0-9._-]+$/i),
});

export const auditLogQuerySchema = z.object({
  search: z.string().trim().optional(),
  action: z.string().trim().optional(),
  entity: z.string().trim().optional(),
  organizationId: z.string().uuid().optional(),
  limit: z.coerce.number().int().min(1).max(200).default(50),
});

export type UpdateOrganizationProfileInput = z.infer<typeof updateOrganizationProfileSchema>;
export type UpsertSystemSettingInput = z.infer<typeof upsertSystemSettingSchema>;
export type AuditLogQuery = z.infer<typeof auditLogQuerySchema>;
