import { z } from 'zod';

export const employeeDepartmentEnum = z.enum([
  'SANITATION_OPERATIONS',
  'FLEET_LOGISTICS',
  'CUSTOMER_SERVICE',
  'FINANCE_BILLING',
  'COMPLIANCE_SAFETY',
  'ADMINISTRATION',
  'MAINTENANCE',
]);

export const employeePositionEnum = z.enum([
  'DRIVER',
  'WASTE_COLLECTOR',
  'SUPERVISOR',
  'OPERATIONS_MANAGER',
  'DISPATCHER',
  'MECHANIC',
  'FINANCE_OFFICER',
  'CUSTOMER_SUPPORT',
  'SAFETY_INSPECTOR',
  'ADMINISTRATOR',
]);

export const employmentStatusEnum = z.enum(['ACTIVE', 'ON_LEAVE', 'SUSPENDED', 'TERMINATED']);
export const shiftTypeEnum = z.enum(['MORNING', 'AFTERNOON', 'NIGHT', 'ROTATIONAL']);

const isoDateString = z
  .string()
  .datetime()
  .or(z.string().regex(/^\d{4}-\d{2}-\d{2}$/));

export const createEmployeeSchema = z.object({
  employeeNumber: z.string().trim().min(2).max(50).toUpperCase().optional(),
  firstName: z.string().trim().min(1).max(100),
  lastName: z.string().trim().min(1).max(100),
  email: z.string().email().optional().or(z.literal('')),
  phone: z.string().trim().min(5).max(50),
  nationalId: z.string().trim().max(60).optional(),
  department: employeeDepartmentEnum.default('SANITATION_OPERATIONS'),
  position: employeePositionEnum.default('WASTE_COLLECTOR'),
  employmentStatus: employmentStatusEnum.default('ACTIVE'),
  shiftType: shiftTypeEnum.default('MORNING'),
  hireDate: isoDateString.optional(),
  licenseNumber: z.string().trim().max(80).optional().nullable(),
  licenseClass: z.string().trim().max(50).optional().nullable(),
  licenseExpiry: isoDateString.optional().nullable(),
  emergencyContactName: z.string().trim().max(120).optional().nullable(),
  emergencyContactPhone: z.string().trim().max(50).optional().nullable(),
  notes: z.string().trim().max(1500).optional(),
  organizationId: z.string().uuid().optional(),
});

export const updateEmployeeSchema = z.object({
  firstName: z.string().trim().min(1).max(100).optional(),
  lastName: z.string().trim().min(1).max(100).optional(),
  email: z.string().email().nullable().optional().or(z.literal('')),
  phone: z.string().trim().min(5).max(50).optional(),
  nationalId: z.string().trim().max(60).nullable().optional(),
  department: employeeDepartmentEnum.optional(),
  position: employeePositionEnum.optional(),
  employmentStatus: employmentStatusEnum.optional(),
  shiftType: shiftTypeEnum.optional(),
  licenseNumber: z.string().trim().max(80).nullable().optional(),
  licenseClass: z.string().trim().max(50).nullable().optional(),
  licenseExpiry: isoDateString.nullable().optional(),
  emergencyContactName: z.string().trim().max(120).nullable().optional(),
  emergencyContactPhone: z.string().trim().max(50).nullable().optional(),
  notes: z.string().trim().max(1500).nullable().optional(),
});

export const employeeQuerySchema = z.object({
  search: z.string().trim().optional(),
  department: employeeDepartmentEnum.optional(),
  position: employeePositionEnum.optional(),
  employmentStatus: employmentStatusEnum.optional(),
  shiftType: shiftTypeEnum.optional(),
  organizationId: z.string().uuid().optional(),
});

export const createTeamSchema = z.object({
  teamCode: z.string().trim().min(2).max(50).toUpperCase().optional(),
  name: z.string().trim().min(2).max(120),
  description: z.string().trim().max(1000).optional(),
  shiftType: shiftTypeEnum.default('MORNING'),
  isActive: z.boolean().default(true),
  supervisorId: z.string().uuid().optional().nullable(),
  organizationId: z.string().uuid().optional(),
});

export const updateTeamSchema = z.object({
  name: z.string().trim().min(2).max(120).optional(),
  description: z.string().trim().max(1000).nullable().optional(),
  shiftType: shiftTypeEnum.optional(),
  isActive: z.boolean().optional(),
  supervisorId: z.string().uuid().nullable().optional(),
});

export const addTeamMemberSchema = z.object({
  employeeId: z.string().uuid(),
  roleInTeam: z.string().trim().min(2).max(60).default('COLLECTOR'),
});

export const teamMemberParamsSchema = z.object({
  teamId: z.string().uuid(),
  employeeId: z.string().uuid(),
});

export const teamIdParamSchema = z.object({
  teamId: z.string().uuid(),
});

export type CreateEmployeeInput = z.infer<typeof createEmployeeSchema>;
export type UpdateEmployeeInput = z.infer<typeof updateEmployeeSchema>;
export type EmployeeQuery = z.infer<typeof employeeQuerySchema>;
export type CreateTeamInput = z.infer<typeof createTeamSchema>;
export type UpdateTeamInput = z.infer<typeof updateTeamSchema>;
export type AddTeamMemberInput = z.infer<typeof addTeamMemberSchema>;
