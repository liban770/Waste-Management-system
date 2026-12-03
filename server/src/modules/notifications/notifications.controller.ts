import type { Request, Response } from 'express';
import { sendCreated, sendSuccess } from '../../common/utils/apiResponse.js';
import { notificationsService } from './notifications.service.js';
import type {
  NotificationQuery,
  CreateAnnouncementInput,
  UpdatePreferencesInput,
} from './notifications.schemas.js';

export const notificationsController = {
  async listNotifications(req: Request, res: Response) {
    const query = (res.locals.validated?.query as NotificationQuery) ?? {};
    const items = await notificationsService.listNotifications(query, req.user!);
    return sendSuccess(res, items);
  },

  async getSummary(req: Request, res: Response) {
    const summary = await notificationsService.getSummary(req.user!);
    return sendSuccess(res, summary);
  },

  async markAsRead(req: Request, res: Response) {
    const id = req.params.id as string;
    const updated = await notificationsService.markAsRead(id, req.user!);
    return sendSuccess(res, updated);
  },

  async markAllAsRead(req: Request, res: Response) {
    const result = await notificationsService.markAllAsRead(req.user!);
    return sendSuccess(res, result);
  },

  async deleteNotification(req: Request, res: Response) {
    const id = req.params.id as string;
    await notificationsService.deleteNotification(id, req.user!);
    return sendSuccess(res, { message: 'Notification deleted successfully' });
  },

  async getPreferences(req: Request, res: Response) {
    const prefs = await notificationsService.getPreferences(req.user!);
    return sendSuccess(res, prefs);
  },

  async updatePreferences(req: Request, res: Response) {
    const input = req.body as UpdatePreferencesInput;
    const context = { ipAddress: req.ip, userAgent: req.get('user-agent') };
    const updated = await notificationsService.updatePreferences(input, req.user!, context);
    return sendSuccess(res, updated);
  },

  async listAnnouncements(req: Request, res: Response) {
    const items = await notificationsService.listAnnouncements(req.user!);
    return sendSuccess(res, items);
  },

  async createAnnouncement(req: Request, res: Response) {
    const input = req.body as CreateAnnouncementInput;
    const context = { ipAddress: req.ip, userAgent: req.get('user-agent') };
    const created = await notificationsService.createAnnouncement(input, req.user!, context);
    return sendCreated(res, created);
  },

  async deleteAnnouncement(req: Request, res: Response) {
    const id = req.params.id as string;
    const context = { ipAddress: req.ip, userAgent: req.get('user-agent') };
    await notificationsService.deleteAnnouncement(id, req.user!, context);
    return sendSuccess(res, { message: 'Announcement deleted successfully' });
  },

  async dispatchOperationalAlerts(req: Request, res: Response) {
    const context = { ipAddress: req.ip, userAgent: req.get('user-agent') };
    const result = await notificationsService.dispatchOperationalAlerts(req.user!, context);
    return sendSuccess(res, result);
  },
};
