import { apiClient } from './apiClient';
import type { CustomerType } from './customer.service';

export type BillingCycle = 'WEEKLY' | 'MONTHLY' | 'QUARTERLY' | 'SEMI_ANNUAL' | 'ANNUAL' | 'ONE_TIME';

export type PickupFrequency = 'DAILY' | 'TWICE_WEEKLY' | 'WEEKLY' | 'BIWEEKLY' | 'MONTHLY' | 'ON_DEMAND';

export type ContractStatus = 'DRAFT' | 'ACTIVE' | 'PAUSED' | 'EXPIRED' | 'CANCELLED' | 'TERMINATED';

export type ContractEventType =
  | 'CREATED'
  | 'ACTIVATED'
  | 'PAUSED'
  | 'RESUMED'
  | 'RENEWED'
  | 'PLAN_CHANGED'
  | 'CANCELLED'
  | 'TERMINATED';

export interface ServicePlan {
  id: string;
  organizationId: string;
  planCode: string;
  name: string;
  description?: string | null;
  targetCustomerType: CustomerType;
  wasteCategoryId?: string | null;
  wasteCategory?: { id: string; name: string; code: string; colorHex: string } | null;
  pickupFrequency: PickupFrequency;
  pickupsPerPeriod: number;
  includedWeightKg?: number | null;
  billingCycle: BillingCycle;
  priceUsd: number;
  overageRatePerKg: number;
  currency: string;
  isActive: boolean;
  _count?: { contracts: number };
  createdAt: string;
  updatedAt: string;
}

export interface ContractEvent {
  id: string;
  contractId: string;
  eventType: ContractEventType;
  previousStatus?: ContractStatus | null;
  newStatus?: ContractStatus | null;
  notes?: string | null;
  actor?: { id: string; firstName: string; lastName: string; email: string } | null;
  createdAt: string;
}

export interface CustomerContract {
  id: string;
  organizationId: string;
  contractNumber: string;
  customerId: string;
  customer?: {
    id: string;
    customerNumber: string;
    name: string;
    type: CustomerType;
    phone: string;
    email?: string | null;
  } | null;
  servicePlanId?: string | null;
  servicePlan?: {
    id: string;
    planCode: string;
    name: string;
    billingCycle: BillingCycle;
    pickupFrequency: PickupFrequency;
    priceUsd: number;
    includedWeightKg?: number | null;
  } | null;
  serviceAreaId?: string | null;
  serviceArea?: { id: string; code: string; name: string } | null;
  title: string;
  status: ContractStatus;
  billingCycle: BillingCycle;
  pickupFrequency: PickupFrequency;
  cyclePriceUsd: number;
  monthlyEquivalentUsd: number;
  currency: string;
  startDate: string;
  endDate?: string | null;
  nextBillingDate?: string | null;
  autoRenew: boolean;
  renewalCount: number;
  slaResponseHours?: number | null;
  termsAndConditions?: string | null;
  notes?: string | null;
  suspendedAt?: string | null;
  cancelledAt?: string | null;
  cancellationReason?: string | null;
  events?: ContractEvent[];
  _count?: { events: number };
  createdAt: string;
  updatedAt: string;
}

export interface ContractSummary {
  totalPlans: number;
  activePlans: number;
  totalContracts: number;
  activeContracts: number;
  pausedContracts: number;
  draftContracts: number;
  expiredContracts: number;
  cancelledContracts: number;
  expiringWithin30Days: number;
  monthlyRecurringRevenueUsd: number;
  annualizedRunRateUsd: number;
}

export const contractService = {
  // Service Plans
  async getPlans(query?: { search?: string; isActive?: string; targetCustomerType?: string }) {
    return apiClient.get<ServicePlan[]>('/contracts/plans', {
      query: query as Record<string, string | number>,
    });
  },

  async createPlan(payload: {
    planCode?: string;
    name: string;
    description?: string;
    targetCustomerType: CustomerType;
    pickupFrequency: PickupFrequency;
    pickupsPerPeriod: number;
    includedWeightKg?: number | null;
    billingCycle: BillingCycle;
    priceUsd: number;
    overageRatePerKg?: number;
  }) {
    const res = await apiClient.post<ServicePlan>('/contracts/plans', payload);
    return res.data;
  },

  async updatePlan(
    id: string,
    payload: {
      name?: string;
      description?: string | null;
      priceUsd?: number;
      isActive?: boolean;
    }
  ) {
    const res = await apiClient.patch<ServicePlan>(`/contracts/plans/${id}`, payload);
    return res.data;
  },

  async deletePlan(id: string) {
    const res = await apiClient.delete<{ message: string }>(`/contracts/plans/${id}`);
    return res.data;
  },

  // Contracts & Subscriptions
  async getContracts(query?: { search?: string; status?: string; expiringSoon?: string }) {
    return apiClient.get<CustomerContract[]>('/contracts', {
      query: query as Record<string, string | number>,
    });
  },

  async getSummary() {
    return apiClient.get<ContractSummary>('/contracts/summary');
  },

  async getContract(id: string) {
    const res = await apiClient.get<CustomerContract>(`/contracts/${id}`);
    return res.data;
  },

  async createContract(payload: {
    contractNumber?: string;
    customerId: string;
    servicePlanId?: string | null;
    title: string;
    status?: 'DRAFT' | 'ACTIVE';
    billingCycle?: BillingCycle;
    pickupFrequency?: PickupFrequency;
    cyclePriceUsd?: number;
    startDate: string;
    endDate?: string | null;
    autoRenew?: boolean;
    slaResponseHours?: number | null;
    termsAndConditions?: string;
    notes?: string;
  }) {
    const res = await apiClient.post<CustomerContract>('/contracts', payload);
    return res.data;
  },

  async activateContract(id: string, notes?: string) {
    const res = await apiClient.post<CustomerContract>(`/contracts/${id}/activate`, { notes });
    return res.data;
  },

  async pauseContract(id: string, notes?: string) {
    const res = await apiClient.post<CustomerContract>(`/contracts/${id}/pause`, { notes });
    return res.data;
  },

  async resumeContract(id: string, notes?: string) {
    const res = await apiClient.post<CustomerContract>(`/contracts/${id}/resume`, { notes });
    return res.data;
  },

  async renewContract(
    id: string,
    payload: {
      extensionMonths: number;
      newCyclePriceUsd?: number;
      notes?: string;
    }
  ) {
    const res = await apiClient.post<CustomerContract>(`/contracts/${id}/renew`, payload);
    return res.data;
  },

  async cancelContract(id: string, payload: { reason: string; terminate?: boolean }) {
    const res = await apiClient.post<CustomerContract>(`/contracts/${id}/cancel`, payload);
    return res.data;
  },

  async deleteContract(id: string) {
    const res = await apiClient.delete<{ message: string }>(`/contracts/${id}`);
    return res.data;
  },
};
