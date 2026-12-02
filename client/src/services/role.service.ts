import { apiClient } from './apiClient';
import type { Role, Permission } from '@/types/auth';

export interface CreateRolePayload {
  name: string;
  code: string;
  description?: string;
  permissionCodes: string[];
}

export interface UpdateRolePayload {
  name?: string;
  description?: string;
  permissionCodes?: string[];
}

export const roleService = {
  async getRoles(organizationId?: string) {
    const query = organizationId ? { organizationId } : undefined;
    return apiClient.get<Role[]>('/roles', { query });
  },

  async getRole(id: string) {
    const res = await apiClient.get<Role>(`/roles/${id}`);
    return res.data;
  },

  async getPermissions() {
    return apiClient.get<Permission[]>('/roles/permissions');
  },

  async createRole(payload: CreateRolePayload) {
    const res = await apiClient.post<Role>('/roles', payload);
    return res.data;
  },

  async updateRole(id: string, payload: UpdateRolePayload) {
    const res = await apiClient.patch<Role>(`/roles/${id}`, payload);
    return res.data;
  },

  async deleteRole(id: string) {
    const res = await apiClient.delete<{ message: string }>(`/roles/${id}`);
    return res.data;
  },
};
