import { z } from 'zod';
import { shiftTypeEnum } from '../employees/employees.schemas.js';

export const assignmentStatusEnum = z.enum([
  'SCHEDULED',
  'DISPATCHED',
  'IN_PROGRESS',
  'COMPLETED',
  'CANCELLED',
]);

const timeRegex = /^([01]\d|2[0-3]):([0-5]\d)$/;
const isoDateString = z
  .string()
  .datetime()
  .or(z.string().regex(/^\d{4}-\d{2}-\d{2}$/));

export const createAssignmentSchema = z
  .object({
    assignmentCode: z.string().trim().min(2).max(50).toUpperCase().optional(),
    title: z.string().trim().min(2).max(150),
    assignmentDate: isoDateString,
    shiftType: shiftTypeEnum.default('MORNING'),
    startTime: z.string().regex(timeRegex, 'Start time must be in HH:MM 24-hour format'),
    endTime: z.string().regex(timeRegex, 'End time must be in HH:MM 24-hour format'),
    teamId: z.string().uuid().optional().nullable(),
    driverId: z.string().uuid().optional().nullable(),
    vehicleId: z.string().uuid().optional().nullable(),
    routeId: z.string().uuid().optional().nullable(),
    collectionRequestId: z.string().uuid().optional().nullable(),
    notes: z.string().trim().max(1500).optional(),
    organizationId: z.string().uuid().optional(),
  })
  .refine((d) => d.startTime < d.endTime, {
    message: 'End time must be later than start time',
    path: ['endTime'],
  });

export const updateAssignmentSchema = z.object({
  title: z.string().trim().min(2).max(150).optional(),
  assignmentDate: isoDateString.optional(),
  shiftType: shiftTypeEnum.optional(),
  startTime: z.string().regex(timeRegex).optional(),
  endTime: z.string().regex(timeRegex).optional(),
  teamId: z.string().uuid().nullable().optional(),
  driverId: z.string().uuid().nullable().optional(),
  vehicleId: z.string().uuid().nullable().optional(),
  routeId: z.string().uuid().nullable().optional(),
  collectionRequestId: z.string().uuid().nullable().optional(),
  notes: z.string().trim().max(1500).nullable().optional(),
});

export const assignmentActionNotesSchema = z.object({
  notes: z.string().trim().max(1000).optional(),
});

export const assignmentQuerySchema = z.object({
  search: z.string().trim().optional(),
  status: assignmentStatusEnum.optional(),
  shiftType: shiftTypeEnum.optional(),
  date: isoDateString.optional(),
  vehicleId: z.string().uuid().optional(),
  driverId: z.string().uuid().optional(),
  teamId: z.string().uuid().optional(),
  organizationId: z.string().uuid().optional(),
});

export type CreateAssignmentInput = z.infer<typeof createAssignmentSchema>;
export type UpdateAssignmentInput = z.infer<typeof updateAssignmentSchema>;
export type AssignmentActionNotesInput = z.infer<typeof assignmentActionNotesSchema>;
export type AssignmentQuery = z.infer<typeof assignmentQuerySchema>;
