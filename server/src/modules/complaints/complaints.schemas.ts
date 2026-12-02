import { z } from 'zod';

export const complaintCategoryEnum = z.enum([
  'MISSED_COLLECTION',
  'ILLEGAL_DUMPING',
  'OVERFLOWING_BIN',
  'DAMAGED_BIN',
  'BILLING_DISPUTE',
  'HAZARDOUS_SPILL',
  'ODOR_NUISANCE',
  'STAFF_CONDUCT',
  'OTHER',
]);

export const complaintSeverityEnum = z.enum(['LOW', 'MEDIUM', 'HIGH', 'CRITICAL']);

export const complaintStatusEnum = z.enum([
  'OPEN',
  'UNDER_INVESTIGATION',
  'ASSIGNED',
  'IN_PROGRESS',
  'RESOLVED',
  'CLOSED',
  'REJECTED',
]);

export const createComplaintSchema = z.object({
  ticketNumber: z.string().trim().min(2).max(50).toUpperCase().optional(),
  category: complaintCategoryEnum.default('MISSED_COLLECTION'),
  severity: complaintSeverityEnum.default('MEDIUM'),
  isIllegalDumping: z.boolean().optional(),
  title: z.string().trim().min(3).max(200),
  description: z.string().trim().min(5).max(3000),
  reporterName: z.string().trim().min(2).max(120),
  reporterPhone: z.string().trim().max(50).optional(),
  reporterEmail: z.string().email().optional().or(z.literal('')),
  locationAddress: z.string().trim().min(3).max(255),
  latitude: z.number().min(-90).max(90).optional().nullable(),
  longitude: z.number().min(-180).max(180).optional().nullable(),
  evidencePhotoUrl: z.string().url().optional().or(z.literal('')),
  customerId: z.string().uuid().optional().nullable(),
  serviceAreaId: z.string().uuid().optional().nullable(),
  organizationId: z.string().uuid().optional(),
});

export const updateComplaintSchema = z.object({
  category: complaintCategoryEnum.optional(),
  severity: complaintSeverityEnum.optional(),
  title: z.string().trim().min(3).max(200).optional(),
  description: z.string().trim().min(5).max(3000).optional(),
  locationAddress: z.string().trim().min(3).max(255).optional(),
  latitude: z.number().min(-90).max(90).nullable().optional(),
  longitude: z.number().min(-180).max(180).nullable().optional(),
});

export const assignComplaintSchema = z.object({
  assignedEmployeeId: z.string().uuid().optional().nullable(),
  assignedTeamId: z.string().uuid().optional().nullable(),
  notes: z.string().trim().max(1000).optional(),
});

export const transitionComplaintStatusSchema = z.object({
  status: complaintStatusEnum,
  resolutionNotes: z.string().trim().max(2000).optional(),
});

export const addComplaintCommentSchema = z.object({
  comment: z.string().trim().min(2).max(2000),
  isInternal: z.boolean().default(false),
});

export const complaintQuerySchema = z.object({
  search: z.string().trim().optional(),
  status: complaintStatusEnum.optional(),
  category: complaintCategoryEnum.optional(),
  severity: complaintSeverityEnum.optional(),
  isIllegalDumping: z
    .enum(['true', 'false'])
    .transform((v) => v === 'true')
    .optional(),
  organizationId: z.string().uuid().optional(),
});

export type CreateComplaintInput = z.infer<typeof createComplaintSchema>;
export type UpdateComplaintInput = z.infer<typeof updateComplaintSchema>;
export type AssignComplaintInput = z.infer<typeof assignComplaintSchema>;
export type TransitionComplaintStatusInput = z.infer<typeof transitionComplaintStatusSchema>;
export type AddComplaintCommentInput = z.infer<typeof addComplaintCommentSchema>;
export type ComplaintQuery = z.infer<typeof complaintQuerySchema>;
