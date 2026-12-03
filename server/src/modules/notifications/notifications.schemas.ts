import { z } from 'zod';

export const notificationTypeEnum = z.enum([
  'COLLECTION_UPDATE',
  'SCHEDULE_REMINDER',
  'INVOICE_ISSUED',
  'PAYMENT_RECEIVED',
  'CONTRACT_RENEWAL',
  'COMPLAINT_ALERT',
  'FLEET_MAINTENANCE',
  'LICENSE_EXPIRY',
  'ANNOUNCEMENT',
  'SYSTEM',
]);

export const notificationPriorityEnum = z.enum(['LOW', 'NORMAL', 'HIGH', 'URGENT']);

export const notificationChannelEnum = z.enum(['IN_APP', 'EMAIL', 'SMS']);

export const notificationQuerySchema = z.object({
  isRead: z
    .enum(['true', 'false'])
    .transform((v) => v === 'true')
    .optional(),
  type: notificationTypeEnum.optional(),
  priority: notificationPriorityEnum.optional(),
  search: z.string().trim().optional(),
  limit: z.coerce.number().int().min(1).max(200).optional(),
});

export const createAnnouncementSchema = z.object({
  title: z.string().trim().min(3).max(200),
  body: z.string().trim().min(5).max(4000),
  priority: notificationPriorityEnum.default('NORMAL'),
  targetRoleCode: z.string().trim().min(2).max(80).toUpperCase().optional().nullable(),
  expiresAt: z
    .string()
    .datetime()
    .or(z.string().regex(/^\d{4}-\d{2}-\d{2}$/))
    .optional()
    .nullable(),
  platformWide: z.boolean().default(false),
  organizationId: z.string().uuid().optional(),
});

export const updatePreferencesSchema = z.object({
  inAppEnabled: z.boolean().optional(),
  emailEnabled: z.boolean().optional(),
  smsEnabled: z.boolean().optional(),
  billingAlerts: z.boolean().optional(),
  collectionAlerts: z.boolean().optional(),
  complaintAlerts: z.boolean().optional(),
  contractAlerts: z.boolean().optional(),
  fleetAlerts: z.boolean().optional(),
  announcementsEnabled: z.boolean().optional(),
});

export type NotificationType = z.infer<typeof notificationTypeEnum>;
export type NotificationPriority = z.infer<typeof notificationPriorityEnum>;
export type NotificationQuery = z.infer<typeof notificationQuerySchema>;
export type CreateAnnouncementInput = z.infer<typeof createAnnouncementSchema>;
export type UpdatePreferencesInput = z.infer<typeof updatePreferencesSchema>;
