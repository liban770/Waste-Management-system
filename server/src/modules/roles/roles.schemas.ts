import { z } from 'zod';
import { paginationQuerySchema } from '../../common/validators/common.schemas.js';

export const createRoleSchema = z.object({
  name: z.string().trim().min(2, 'Role name is required').max(100),
  code: z.string().trim().min(2).max(100).regex(/^[A-Z0-9_]+$/, 'Code must be uppercase letters, numbers, and underscores'),
  description: z.string().trim().max(255).optional(),
  permissionCodes: z.array(z.string().trim()).min(1, 'At least one permission must be selected'),
});

export const updateRoleSchema = z.object({
  name: z.string().trim().min(2).max(100).optional(),
  description: z.string().trim().max(255).optional(),
  permissionCodes: z.array(z.string().trim()).optional(),
});

export const roleQuerySchema = paginationQuerySchema.extend({
  organizationId: z.string().uuid().optional(),
});

export type CreateRoleInput = z.infer<typeof createRoleSchema>;
export type UpdateRoleInput = z.infer<typeof updateRoleSchema>;
export type RoleQuery = z.infer<typeof roleQuerySchema>;
