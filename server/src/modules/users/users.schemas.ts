import { z } from 'zod';

export const userStatusEnum = z.enum(['ACTIVE', 'PENDING', 'SUSPENDED']);

export const createUserSchema = z.object({
  email: z.string().trim().email().max(254).toLowerCase(),
  password: z.string().min(8).max(128),
  firstName: z.string().trim().min(1).max(100),
  lastName: z.string().trim().min(1).max(100),
  phoneNumber: z.string().trim().max(50).optional(),
  roleTitle: z.string().trim().min(2).max(100).default('Staff Member'),
  roleIds: z.array(z.string().uuid()).min(1),
  status: userStatusEnum.default('ACTIVE'),
  organizationId: z.string().uuid().optional(),
});

export const updateUserSchema = z.object({
  firstName: z.string().trim().min(1).max(100).optional(),
  lastName: z.string().trim().min(1).max(100).optional(),
  phoneNumber: z.string().trim().max(50).nullable().optional(),
  status: userStatusEnum.optional(),
  roleTitle: z.string().trim().min(2).max(100).optional(),
  roleIds: z.array(z.string().uuid()).min(1).optional(),
});

export const userQuerySchema = z.object({
  search: z.string().trim().optional(),
  status: userStatusEnum.optional(),
  organizationId: z.string().uuid().optional(),
});

export type CreateUserInput = z.infer<typeof createUserSchema>;
export type UpdateUserInput = z.infer<typeof updateUserSchema>;
export type UserQuery = z.infer<typeof userQuerySchema>;
