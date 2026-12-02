import { apiClient } from './apiClient';
import type { Organization } from '@/types/auth';

export interface OrganizationQueryOptions {
  page?: number;
  pageSize?: number;
  search?: string;
  type?: 'MUNICIPALITY' | 'PRIVATE_COMPANY';
  status?: 'PENDING' | 'ACTIVE' | 'SUSPENDED' | 'REJECTED';
}

export const organizationService = {
  async getOrganizations(options: OrganizationQueryOptions = {}) {
    return apiClient.get<Organization[]>('/organizations', { query: options as Record<string, string | number> });
  },

  async getOrganization(id: string) {
    const res = await apiClient.get<Organization>(`/organizations/${id}`);
    return res.data;
  },

  async updateStatus(id: string, status: 'ACTIVE' | 'SUSPENDED' | 'REJECTED', rejectionReason?: string) {
    const res = await apiClient.patch<Organization>(`/organizations/${id}/status`, { status, rejectionReason });
    return res.data;
  },

  async update(id: string, data: Partial<Organization>) {
    const res = await apiClient.patch<Organization>(`/organizations/${id}`, data);
    return res.data;
  },
};
