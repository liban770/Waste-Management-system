import { apiClient } from './apiClient';

export type NotificationType =
  | 'COLLECTION_UPDATE'
  | 'SCHEDULE_REMINDER'
  | 'INVOICE_ISSUED'
  | 'PAYMENT_RECEIVED'
  | 'CONTRACT_RENEWAL'
  | 'COMPLAINT_ALERT'
  | 'FLEET_MAINTENANCE'
  | 'LICENSE_EXPIRY'
  | 'ANNOUNCEMENT'
  | 'SYSTEM';

export type NotificationPriority = 'LOW' | 'NORMAL' | 'HIGH' | 'URGENT';

export interface NotificationItem {
  id: string;
  organizationId?: string | null;
  recipientId: string;
  senderId?: string | null;
  type: NotificationType;
  priority: NotificationPriority;
  channel: 'IN_APP' | 'EMAIL' | 'SMS';
  title: string;
  message: string;
  entityType?: string | null;
  entityId?: string | null;
  actionUrl?: string | null;
  isRead: boolean;
  readAt?: string | null;
  sender?: { id: string; firstName: string; lastName: string; email: string } | null;
  createdAt: string;
}

export interface NotificationSummary {
  total: number;
  unreadCount: number;
  urgentUnreadCount: number;
  announcementCount: number;
  byType: Record<string, number>;
}

export interface Announcement {
  id: string;
  organizationId?: string | null;
  title: string;
  body: string;
  priority: NotificationPriority;
  targetRoleCode?: string | null;
  recipientCount: number;
  publishedAt: string;
  expiresAt?: string | null;
  author?: { id: string; firstName: string; lastName: string; email: string } | null;
  organization?: { id: string; name: string; type: string } | null;
}

export interface NotificationPreference {
  id: string;
  userId: string;
  inAppEnabled: boolean;
  emailEnabled: boolean;
  smsEnabled: boolean;
  billingAlerts: boolean;
  collectionAlerts: boolean;
  complaintAlerts: boolean;
  contractAlerts: boolean;
  fleetAlerts: boolean;
  announcementsEnabled: boolean;
}

export interface DispatchAlertsResult {
  generatedCount: number;
  scanned: {
    overdueInvoices: number;
    expiringContracts: number;
    criticalDumping: number;
    expiringLicenses: number;
  };
}

export const notificationService = {
  async getNotifications(query?: { isRead?: string; type?: string; priority?: string; search?: string; limit?: number }) {
    return apiClient.get<NotificationItem[]>('/notifications', {
      query: query as Record<string, string | number>,
    });
  },

  async getSummary() {
    return apiClient.get<NotificationSummary>('/notifications/summary');
  },

  async markAsRead(id: string) {
    const res = await apiClient.patch<NotificationItem>(`/notifications/${id}/read`, {});
    return res.data;
  },

  async markAllAsRead() {
    const res = await apiClient.post<{ updatedCount: number }>('/notifications/read-all', {});
    return res.data;
  },

  async deleteNotification(id: string) {
    const res = await apiClient.delete<{ message: string }>(`/notifications/${id}`);
    return res.data;
  },

  async getPreferences() {
    const res = await apiClient.get<NotificationPreference>('/notifications/preferences');
    return res.data;
  },

  async updatePreferences(payload: Partial<Omit<NotificationPreference, 'id' | 'userId'>>) {
    const res = await apiClient.patch<NotificationPreference>('/notifications/preferences', payload);
    return res.data;
  },

  async getAnnouncements() {
    return apiClient.get<Announcement[]>('/notifications/announcements');
  },

  async createAnnouncement(payload: {
    title: string;
    body: string;
    priority: NotificationPriority;
    targetRoleCode?: string | null;
    platformWide?: boolean;
  }) {
    const res = await apiClient.post<Announcement>('/notifications/announcements', payload);
    return res.data;
  },

  async deleteAnnouncement(id: string) {
    const res = await apiClient.delete<{ message: string }>(`/notifications/announcements/${id}`);
    return res.data;
  },

  async dispatchOperationalAlerts() {
    const res = await apiClient.post<DispatchAlertsResult>('/notifications/dispatch-alerts', {});
    return res.data;
  },
};
