import { apiClient, setStoredToken } from './apiClient';
import type { User } from '@/types/auth';

export interface LoginResponse {
  accessToken: string;
  user: User;
}

export interface RegisterOrganizationData {
  firstName: string;
  lastName: string;
  email: string;
  password: string;
  phoneNumber?: string;
  organizationName: string;
  organizationType: 'MUNICIPALITY' | 'PRIVATE_COMPANY';
  registrationNumber: string;
  taxNumber?: string;
  organizationEmail: string;
  organizationPhone: string;
  address?: string;
  city?: string;
  country?: string;
}

export const authService = {
  async login(credentials: { email: string; password: string }): Promise<LoginResponse> {
    const res = await apiClient.post<LoginResponse>('/auth/login', credentials);
    setStoredToken(res.data.accessToken);
    return res.data;
  },

  async register(data: RegisterOrganizationData) {
    const res = await apiClient.post<{ organization: { id: string; name: string }; user: { id: string; email: string } }>(
      '/auth/register',
      data,
    );
    return res.data;
  },

  async getMe(): Promise<User> {
    const res = await apiClient.get<User>('/auth/me');
    return res.data;
  },

  async logout(): Promise<void> {
    try {
      await apiClient.post('/auth/logout');
    } finally {
      setStoredToken(null);
    }
  },
};
