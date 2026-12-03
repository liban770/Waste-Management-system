import { Router } from 'express';
import { validate } from '../../common/middleware/validate.js';
import { authenticate, requireAnyPermission } from '../../common/middleware/authenticate.js';
import { uuidParamSchema } from '../../common/validators/common.schemas.js';
import { notificationsController } from './notifications.controller.js';
import {
  notificationQuerySchema,
  createAnnouncementSchema,
  updatePreferencesSchema,
} from './notifications.schemas.js';

export const notificationsRouter = Router();

notificationsRouter.use(authenticate);

// Personal Inbox
notificationsRouter.get(
  '/',
  validate({ query: notificationQuerySchema }),
  notificationsController.listNotifications
);
notificationsRouter.get('/summary', notificationsController.getSummary);
notificationsRouter.post('/read-all', notificationsController.markAllAsRead);
notificationsRouter.patch(
  '/:id/read',
  validate({ params: uuidParamSchema }),
  notificationsController.markAsRead
);
notificationsRouter.delete(
  '/:id',
  validate({ params: uuidParamSchema }),
  notificationsController.deleteNotification
);

// Preferences
notificationsRouter.get('/preferences', notificationsController.getPreferences);
notificationsRouter.patch(
  '/preferences',
  validate({ body: updatePreferencesSchema }),
  notificationsController.updatePreferences
);

// Announcements & Broadcasts
notificationsRouter.get('/announcements', notificationsController.listAnnouncements);
notificationsRouter.post(
  '/announcements',
  requireAnyPermission(['settings:manage', 'users:manage', 'complaints:manage']),
  validate({ body: createAnnouncementSchema }),
  notificationsController.createAnnouncement
);
notificationsRouter.delete(
  '/announcements/:id',
  requireAnyPermission(['settings:manage', 'users:manage', 'complaints:manage']),
  validate({ params: uuidParamSchema }),
  notificationsController.deleteAnnouncement
);

// Cross-module Operational Alert Sweep
notificationsRouter.post(
  '/dispatch-alerts',
  requireAnyPermission(['settings:manage', 'billing:manage', 'contracts:manage', 'complaints:manage']),
  notificationsController.dispatchOperationalAlerts
);
