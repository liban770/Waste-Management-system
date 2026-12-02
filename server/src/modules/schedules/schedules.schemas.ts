import { z } from 'zod';

export const scheduleFrequencyEnum = z.enum(['DAILY', 'WEEKLY', 'BIWEEKLY', 'MONTHLY', 'ONE_TIME']);
export const scheduleTargetTypeEnum = z.enum(['NEIGHBORHOOD', 'SERVICE_AREA', 'CUSTOMER', 'ROUTE']);
export const scheduleStatusEnum = z.enum(['ACTIVE', 'PAUSED', 'COMPLETED', 'CANCELLED']);

const timeRegex = /^([01]\d|2[0-3]):([0-5]\d)$/;
const isoDateString = z
  .string()
  .datetime()
  .or(z.string().regex(/^\d{4}-\d{2}-\d{2}$/));

export const createScheduleSchema = z
  .object({
    scheduleCode: z.string().trim().min(2).max(50).toUpperCase().optional(),
    title: z.string().trim().min(2).max(150),
    description: z.string().trim().max(1500).optional(),
    frequency: scheduleFrequencyEnum.default('WEEKLY'),
    targetType: scheduleTargetTypeEnum.default('ROUTE'),
    status: scheduleStatusEnum.default('ACTIVE'),
    daysOfWeek: z.array(z.number().int().min(0).max(6)).default([]),
    dayOfMonth: z.number().int().min(1).max(31).optional().nullable(),
    startTime: z.string().regex(timeRegex, 'Start time must be in HH:MM 24-hour format'),
    endTime: z.string().regex(timeRegex, 'End time must be in HH:MM 24-hour format'),
    effectiveFrom: isoDateString.optional(),
    effectiveTo: isoDateString.optional().nullable(),
    routeId: z.string().uuid().optional().nullable(),
    customerId: z.string().uuid().optional().nullable(),
    neighborhoodId: z.string().uuid().optional().nullable(),
    serviceAreaId: z.string().uuid().optional().nullable(),
    wasteCategoryId: z.string().uuid().optional().nullable(),
    assignedTeamName: z.string().trim().max(120).optional().nullable(),
    assignedDriverName: z.string().trim().max(120).optional().nullable(),
    assignedVehiclePlate: z.string().trim().max(50).toUpperCase().optional().nullable(),
    notes: z.string().trim().max(1000).optional(),
    organizationId: z.string().uuid().optional(),
  })
  .refine((data) => data.startTime < data.endTime, {
    message: 'End time must be later than start time',
    path: ['endTime'],
  });

export const updateScheduleSchema = z
  .object({
    title: z.string().trim().min(2).max(150).optional(),
    description: z.string().trim().max(1500).nullable().optional(),
    frequency: scheduleFrequencyEnum.optional(),
    targetType: scheduleTargetTypeEnum.optional(),
    status: scheduleStatusEnum.optional(),
    daysOfWeek: z.array(z.number().int().min(0).max(6)).optional(),
    dayOfMonth: z.number().int().min(1).max(31).nullable().optional(),
    startTime: z.string().regex(timeRegex, 'Start time must be in HH:MM 24-hour format').optional(),
    endTime: z.string().regex(timeRegex, 'End time must be in HH:MM 24-hour format').optional(),
    effectiveFrom: isoDateString.optional(),
    effectiveTo: isoDateString.nullable().optional(),
    routeId: z.string().uuid().nullable().optional(),
    customerId: z.string().uuid().nullable().optional(),
    neighborhoodId: z.string().uuid().nullable().optional(),
    serviceAreaId: z.string().uuid().nullable().optional(),
    wasteCategoryId: z.string().uuid().nullable().optional(),
    assignedTeamName: z.string().trim().max(120).nullable().optional(),
    assignedDriverName: z.string().trim().max(120).nullable().optional(),
    assignedVehiclePlate: z.string().trim().max(50).toUpperCase().nullable().optional(),
    notes: z.string().trim().max(1000).nullable().optional(),
  })
  .refine((data) => !data.startTime || !data.endTime || data.startTime < data.endTime, {
    message: 'End time must be later than start time',
    path: ['endTime'],
  });

export const scheduleQuerySchema = z.object({
  search: z.string().trim().optional(),
  status: scheduleStatusEnum.optional(),
  frequency: scheduleFrequencyEnum.optional(),
  targetType: scheduleTargetTypeEnum.optional(),
  routeId: z.string().uuid().optional(),
  customerId: z.string().uuid().optional(),
  organizationId: z.string().uuid().optional(),
});

export const calendarQuerySchema = z.object({
  startDate: isoDateString.optional(),
  days: z.coerce.number().int().min(1).max(31).default(7).optional(),
  organizationId: z.string().uuid().optional(),
});

export type CreateScheduleInput = z.infer<typeof createScheduleSchema>;
export type UpdateScheduleInput = z.infer<typeof updateScheduleSchema>;
export type ScheduleQuery = z.infer<typeof scheduleQuerySchema>;
export type CalendarQuery = z.infer<typeof calendarQuerySchema>;
