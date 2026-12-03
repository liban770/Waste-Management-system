import { apiClient } from './apiClient';

export interface OrganizationSettings {
  id: string;
  name: string;
  type: 'MUNICIPALITY' | 'PRIVATE_COMPANY';
  status: string;
  registrationNumber: string;
  taxNumber?: string | null;
  email: string;
  phone: string;
  address?: string | null;
  city?: string | null;
  country?: string | null;
}

export interface SystemSettingItem {
  id: string;
  key: string;
  value: unknown;
  description?: string | null;
  isPublic: boolean;
  updatedAt: string;
}

export interface AuditLogEntry {
  id: string;
  action: string;
  entity: string;
  entityId?: string | null;
  details?: Record<string, unknown> | null;
  ipAddress?: string | null;
  userAgent?: string | null;
  createdAt: string;
  user?: { id: string; firstName: string; lastName: string; email: string } | null;
  organization?: { id: string; name: string; type: string } | null;
}

export const settingsService = {
  async getOrganizationSettings() {
    return apiClient.get<OrganizationSettings | null>('/settings/organization');
  },

  async updateOrganizationSettings(payload: Partial<OrganizationSettings>) {
    const res = await apiClient.patch<OrganizationSettings>('/settings/organization', payload);
    return res.data;
  },

  async getSystemSettings() {
    return apiClient.get<SystemSettingItem[]>('/settings/system');
  },

  async upsertSystemSetting(
    key: string,
    payload: { value: unknown; description?: string; isPublic: boolean }
  ) {
    const res = await apiClient.put<SystemSettingItem>(`/settings/system/${encodeURIComponent(key)}`, payload);
    return res.data;
  },

  async getAuditLogs(query?: { search?: string; action?: string; entity?: string; limit?: number }) {
    return apiClient.get<AuditLogEntry[]>('/settings/audit-logs', {
      query: query as Record<string, string | number>,
    });
  },
};
