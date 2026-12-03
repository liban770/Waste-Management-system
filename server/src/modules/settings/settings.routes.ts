import { Router } from 'express';
import { validate } from '../../common/middleware/validate.js';
import { authenticate, requirePermission } from '../../common/middleware/authenticate.js';
import { settingsController } from './settings.controller.js';
import {
  updateOrganizationProfileSchema,
  upsertSystemSettingSchema,
  settingKeyParamSchema,
  auditLogQuerySchema,
} from './settings.schemas.js';

export const settingsRouter = Router();

settingsRouter.use(authenticate);

settingsRouter.get(
  '/organization',
  requirePermission('settings:view'),
  settingsController.getOrganizationSettings
);
settingsRouter.patch(
  '/organization',
  requirePermission('settings:manage'),
  validate({ body: updateOrganizationProfileSchema }),
  settingsController.updateOrganizationSettings
);
settingsRouter.get(
  '/system',
  requirePermission('settings:view'),
  settingsController.listSystemSettings
);
settingsRouter.put(
  '/system/:key',
  requirePermission('settings:manage'),
  validate({ params: settingKeyParamSchema, body: upsertSystemSettingSchema }),
  settingsController.upsertSystemSetting
);
settingsRouter.get(
  '/audit-logs',
  requirePermission('audit-logs:view'),
  validate({ query: auditLogQuerySchema }),
  settingsController.listAuditLogs
);
