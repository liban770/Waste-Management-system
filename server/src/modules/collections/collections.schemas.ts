import { z } from 'zod';
import { massUnitEnum, disposalMethodEnum } from '../waste/waste.schemas.js';

export const collectionStatusEnum = z.enum([
  'PENDING',
  'APPROVED',
  'SCHEDULED',
  'ASSIGNED',
  'IN_PROGRESS',
  'COMPLETED',
  'CANCELLED',
  'FAILED',
]);

export const collectionPriorityEnum = z.enum(['LOW', 'NORMAL', 'HIGH', 'URGENT']);

export const collectionRequestTypeEnum = z.enum([
  'CUSTOMER_REQUEST',
  'MUNICIPAL_SCHEDULED',
  'PUBLIC_ON_DEMAND',
  'EMERGENCY',
]);

const isoDateString = z
  .string()
  .datetime({ message: 'Valid ISO date-time is required' })
  .or(z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must be YYYY-MM-DD or ISO-8601'));

export const createCollectionSchema = z.object({
  requestNumber: z.string().trim().min(2).max(50).toUpperCase().optional(),
  requestType: collectionRequestTypeEnum.default('CUSTOMER_REQUEST'),
  priority: collectionPriorityEnum.default('NORMAL'),
  customerId: z.string().uuid().optional().nullable(),
  customerAddressId: z.string().uuid().optional().nullable(),
  serviceAreaId: z.string().uuid().optional().nullable(),
  collectionLocationId: z.string().uuid().optional().nullable(),
  wasteCategoryId: z.string().uuid('Valid waste category ID is required'),
  wasteTypeId: z.string().uuid().optional().nullable(),
  locationSummary: z.string().trim().min(3, 'Collection location summary is required').max(255),
  estimatedQuantity: z.number().positive('Estimated quantity must be positive').max(1_000_000).optional().nullable(),
  estimatedUnit: massUnitEnum.default('KG'),
  requestedDate: isoDateString.optional(),
  notes: z.string().trim().max(1500).optional(),
  organizationId: z.string().uuid().optional(),
});

export const updateCollectionSchema = z.object({
  priority: collectionPriorityEnum.optional(),
  wasteCategoryId: z.string().uuid().optional(),
  wasteTypeId: z.string().uuid().nullable().optional(),
  locationSummary: z.string().trim().min(3).max(255).optional(),
  estimatedQuantity: z.number().positive().max(1_000_000).nullable().optional(),
  estimatedUnit: massUnitEnum.optional(),
  notes: z.string().trim().max(1500).nullable().optional(),
});

export const approveCollectionSchema = z.object({
  notes: z.string().trim().max(500).optional(),
});

export const scheduleCollectionSchema = z.object({
  scheduledDate: isoDateString,
  scheduledTimeSlot: z.string().trim().max(60).optional(),
  notes: z.string().trim().max(500).optional(),
});

export const assignCollectionSchema = z.object({
  assignedTeamName: z.string().trim().min(2, 'Assigned team name is required').max(120),
  assignedDriverName: z.string().trim().max(120).optional(),
  assignedVehiclePlate: z.string().trim().max(50).toUpperCase().optional(),
  notes: z.string().trim().max(500).optional(),
});

export const startCollectionSchema = z.object({
  notes: z.string().trim().max(500).optional(),
});

export const completeCollectionSchema = z.object({
  actualQuantity: z.number().positive('Collected quantity must be greater than zero').max(1_000_000),
  actualUnit: massUnitEnum.default('KG'),
  completionNotes: z.string().trim().max(1000).optional(),
  recordWaste: z.boolean().default(true),
  disposalMethod: disposalMethodEnum.default('PENDING'),
  disposalFacility: z.string().trim().max(200).optional(),
});

export const cancelCollectionSchema = z.object({
  reason: z.string().trim().min(3, 'Cancellation reason is required').max(1000),
});

export const failCollectionSchema = z.object({
  reason: z.string().trim().min(3, 'Failure reason is required').max(1000),
});

export const collectionQuerySchema = z.object({
  search: z.string().trim().optional(),
  status: collectionStatusEnum.optional(),
  priority: collectionPriorityEnum.optional(),
  requestType: collectionRequestTypeEnum.optional(),
  customerId: z.string().uuid().optional(),
  wasteCategoryId: z.string().uuid().optional(),
  serviceAreaId: z.string().uuid().optional(),
  organizationId: z.string().uuid().optional(),
  page: z.coerce.number().int().positive().default(1).optional(),
  pageSize: z.coerce.number().int().positive().max(100).default(20).optional(),
});

export type CreateCollectionInput = z.infer<typeof createCollectionSchema>;
export type UpdateCollectionInput = z.infer<typeof updateCollectionSchema>;
export type ApproveCollectionInput = z.infer<typeof approveCollectionSchema>;
export type ScheduleCollectionInput = z.infer<typeof scheduleCollectionSchema>;
export type AssignCollectionInput = z.infer<typeof assignCollectionSchema>;
export type StartCollectionInput = z.infer<typeof startCollectionSchema>;
export type CompleteCollectionInput = z.infer<typeof completeCollectionSchema>;
export type CancelCollectionInput = z.infer<typeof cancelCollectionSchema>;
export type FailCollectionInput = z.infer<typeof failCollectionSchema>;
export type CollectionQuery = z.infer<typeof collectionQuerySchema>;
