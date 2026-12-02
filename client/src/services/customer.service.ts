import { apiClient } from './apiClient';

export type CustomerType = 'RESIDENTIAL' | 'COMMERCIAL' | 'INDUSTRIAL' | 'INSTITUTIONAL';
export type CustomerStatus = 'ACTIVE' | 'INACTIVE' | 'SUSPENDED';

export interface CustomerAddress {
  id: string;
  customerId: string;
  label: string;
  addressLine1: string;
  addressLine2?: string | null;
  neighborhoodId?: string | null;
  serviceAreaId?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  isPrimary: boolean;
  serviceArea?: { id: string; name: string; code: string } | null;
  neighborhood?: { id: string; name: string; code: string } | null;
  createdAt?: string;
  updatedAt?: string;
}

export interface Customer {
  id: string;
  organizationId: string;
  customerNumber: string;
  type: CustomerType;
  status: CustomerStatus;
  name: string;
  contactPerson?: string | null;
  email?: string | null;
  phone: string;
  notes?: string | null;
  addresses: CustomerAddress[];
  organization?: {
    id: string;
    name: string;
    type: string;
  };
  createdAt: string;
  updatedAt: string;
}

export interface CustomerListResponse {
  items: Customer[];
  pagination: {
    page: number;
    pageSize: number;
    totalItems: number;
    totalPages: number;
  };
}

export interface CustomerQuery {
  search?: string;
  type?: CustomerType;
  status?: CustomerStatus;
  serviceAreaId?: string;
  organizationId?: string;
  page?: number;
  pageSize?: number;
}

export interface CreateAddressPayload {
  label: string;
  addressLine1: string;
  addressLine2?: string;
  neighborhoodId?: string;
  serviceAreaId?: string;
  latitude?: number;
  longitude?: number;
  isPrimary?: boolean;
}

export interface CreateCustomerPayload {
  name: string;
  customerNumber: string;
  type?: CustomerType;
  status?: CustomerStatus;
  contactPerson?: string;
  email?: string;
  phone: string;
  notes?: string;
  address?: CreateAddressPayload;
}

export interface UpdateCustomerPayload {
  name?: string;
  type?: CustomerType;
  status?: CustomerStatus;
  contactPerson?: string | null;
  email?: string | null;
  phone?: string;
  notes?: string | null;
}

export const customerService = {
  async getCustomers(query?: CustomerQuery) {
    return apiClient.get<CustomerListResponse>('/customers', {
      query: query as Record<string, string | number>,
    });
  },

  async getCustomer(id: string) {
    const res = await apiClient.get<Customer>(`/customers/${id}`);
    return res.data;
  },

  async createCustomer(payload: CreateCustomerPayload) {
    const res = await apiClient.post<Customer>('/customers', payload);
    return res.data;
  },

  async updateCustomer(id: string, payload: UpdateCustomerPayload) {
    const res = await apiClient.patch<Customer>(`/customers/${id}`, payload);
    return res.data;
  },

  async deleteCustomer(id: string) {
    const res = await apiClient.delete<{ message: string }>(`/customers/${id}`);
    return res.data;
  },

  async addAddress(customerId: string, payload: CreateAddressPayload) {
    const res = await apiClient.post<CustomerAddress>(`/customers/${customerId}/addresses`, payload);
    return res.data;
  },

  async updateAddress(customerId: string, addressId: string, payload: Partial<CreateAddressPayload>) {
    const res = await apiClient.patch<CustomerAddress>(`/customers/${customerId}/addresses/${addressId}`, payload);
    return res.data;
  },

  async deleteAddress(customerId: string, addressId: string) {
    const res = await apiClient.delete<{ message: string }>(`/customers/${customerId}/addresses/${addressId}`);
    return res.data;
  },
};
