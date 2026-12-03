import { apiClient } from './apiClient';

export type UserStatus = 'ACTIVE' | 'PENDING' | 'SUSPENDED';

export interface ManagedUser {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  phoneNumber?: string | null;
  status: UserStatus;
  isSuperAdmin: boolean;
  lastLoginAt?: string | null;
  createdAt: string;
  updatedAt: string;
  memberships: Array<{
    id: string;
    organizationId: string;
    roleTitle: string;
    status: string;
    organization: { id: string; name: string; type: string };
    membershipRoles: Array<{
      role: { id: string; code: string; name: string; isSystem: boolean };
    }>;
  }>;
}

export const userService = {
  async getUsers(query?: { search?: string; status?: string }) {
    return apiClient.get<ManagedUser[]>('/users', {
      query: query as Record<string, string>,
    });
  },

  async createUser(payload: {
    email: string;
    password: string;
    firstName: string;
    lastName: string;
    phoneNumber?: string;
    roleTitle: string;
    roleIds: string[];
    status?: UserStatus;
  }) {
    const res = await apiClient.post<ManagedUser>('/users', payload);
    return res.data;
  },

  async updateUser(
    id: string,
    payload: {
      firstName?: string;
      lastName?: string;
      phoneNumber?: string | null;
      status?: UserStatus;
      roleTitle?: string;
      roleIds?: string[];
    }
  ) {
    const res = await apiClient.patch<ManagedUser>(`/users/${id}`, payload);
    return res.data;
  },

  async deleteUser(id: string) {
    const res = await apiClient.delete<{ message: string }>(`/users/${id}`);
    return res.data;
  },
};
