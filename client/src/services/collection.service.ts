import { apiClient } from './apiClient';
import type { MassUnit, DisposalMethod, HazardLevel } from './waste.service';

export type CollectionStatus =
  | 'PENDING'
  | 'APPROVED'
  | 'SCHEDULED'
  | 'ASSIGNED'
  | 'IN_PROGRESS'
  | 'COMPLETED'
  | 'CANCELLED'
  | 'FAILED';

export type CollectionPriority = 'LOW' | 'NORMAL' | 'HIGH' | 'URGENT';

export type CollectionRequestType =
  | 'CUSTOMER_REQUEST'
  | 'MUNICIPAL_SCHEDULED'
  | 'PUBLIC_ON_DEMAND'
  | 'EMERGENCY';

export interface CollectionStatusHistoryItem {
  id: string;
  collectionRequestId: string;
  fromStatus?: CollectionStatus | null;
  toStatus: CollectionStatus;
  reason?: string | null;
  changedBy?: {
    id: string;
    firstName: string;
    lastName: string;
    email: string;
  } | null;
  createdAt: string;
}

export interface CollectionRequest {
  id: string;
  organizationId: string;
  requestNumber: string;
  requestType: CollectionRequestType;
  status: CollectionStatus;
  priority: CollectionPriority;
  customerId?: string | null;
  customerAddressId?: string | null;
  serviceAreaId?: string | null;
  collectionLocationId?: string | null;
  wasteCategoryId: string;
  wasteTypeId?: string | null;
  locationSummary: string;
  estimatedQuantity?: number | null;
  estimatedUnit: MassUnit;
  actualQuantity?: number | null;
  actualUnit?: MassUnit | null;
  actualQuantityKg?: number | null;
  requestedDate: string;
  scheduledDate?: string | null;
  scheduledTimeSlot?: string | null;
  assignedTeamName?: string | null;
  assignedDriverName?: string | null;
  assignedVehiclePlate?: string | null;
  startedAt?: string | null;
  completedAt?: string | null;
  cancelledAt?: string | null;
  cancellationReason?: string | null;
  failedAt?: string | null;
  failureReason?: string | null;
  notes?: string | null;
  completionNotes?: string | null;
  approvedAt?: string | null;
  wasteRecordId?: string | null;
  customer?: {
    id: string;
    customerNumber: string;
    name: string;
    type: string;
    phone: string;
  } | null;
  serviceArea?: { id: string; name: string; code: string } | null;
  collectionLocation?: { id: string; name: string; code: string; address: string } | null;
  wasteCategory: {
    id: string;
    name: string;
    code: string;
    colorHex: string;
    isHazardous: boolean;
    isRecyclable: boolean;
  };
  wasteType?: {
    id: string;
    name: string;
    code: string;
    hazardLevel: HazardLevel;
  } | null;
  wasteRecord?: {
    id: string;
    recordNumber: string;
    quantityKg: number;
    disposalMethod: DisposalMethod;
  } | null;
  organization?: { id: string; name: string; type: string };
  history?: CollectionStatusHistoryItem[];
  createdAt: string;
  updatedAt: string;
}

export interface CollectionListResponse {
  items: CollectionRequest[];
  pagination: {
    page: number;
    pageSize: number;
    totalItems: number;
    totalPages: number;
  };
}

export interface CollectionSummary {
  totalRequests: number;
  activeRequests: number;
  byStatus: Record<CollectionStatus, number>;
  totalCollectedKg: number;
  totalCollectedTonnes: number;
  completionRatePercent: number;
}

export interface CreateCollectionPayload {
  requestNumber?: string;
  requestType?: CollectionRequestType;
  priority?: CollectionPriority;
  customerId?: string | null;
  serviceAreaId?: string | null;
  collectionLocationId?: string | null;
  wasteCategoryId: string;
  wasteTypeId?: string | null;
  locationSummary: string;
  estimatedQuantity?: number | null;
  estimatedUnit?: MassUnit;
  requestedDate?: string;
  notes?: string;
}

export const collectionService = {
  async getCollections(query?: {
    search?: string;
    status?: CollectionStatus;
    priority?: CollectionPriority;
    page?: number;
    pageSize?: number;
  }) {
    return apiClient.get<CollectionListResponse>('/collections', {
      query: query as Record<string, string | number>,
    });
  },

  async getSummary() {
    return apiClient.get<CollectionSummary>('/collections/summary');
  },

  async getCollection(id: string) {
    const res = await apiClient.get<CollectionRequest>(`/collections/${id}`);
    return res.data;
  },

  async createCollection(payload: CreateCollectionPayload) {
    const res = await apiClient.post<CollectionRequest>('/collections', payload);
    return res.data;
  },

  async approveCollection(id: string, notes?: string) {
    const res = await apiClient.post<CollectionRequest>(`/collections/${id}/approve`, { notes });
    return res.data;
  },

  async scheduleCollection(id: string, payload: { scheduledDate: string; scheduledTimeSlot?: string; notes?: string }) {
    const res = await apiClient.post<CollectionRequest>(`/collections/${id}/schedule`, payload);
    return res.data;
  },

  async assignCollection(
    id: string,
    payload: { assignedTeamName: string; assignedDriverName?: string; assignedVehiclePlate?: string; notes?: string }
  ) {
    const res = await apiClient.post<CollectionRequest>(`/collections/${id}/assign`, payload);
    return res.data;
  },

  async startCollection(id: string, notes?: string) {
    const res = await apiClient.post<CollectionRequest>(`/collections/${id}/start`, { notes });
    return res.data;
  },

  async completeCollection(
    id: string,
    payload: {
      actualQuantity: number;
      actualUnit: MassUnit;
      completionNotes?: string;
      recordWaste?: boolean;
      disposalMethod?: DisposalMethod;
      disposalFacility?: string;
    }
  ) {
    const res = await apiClient.post<CollectionRequest>(`/collections/${id}/complete`, payload);
    return res.data;
  },

  async cancelCollection(id: string, reason: string) {
    const res = await apiClient.post<CollectionRequest>(`/collections/${id}/cancel`, { reason });
    return res.data;
  },

  async failCollection(id: string, reason: string) {
    const res = await apiClient.post<CollectionRequest>(`/collections/${id}/fail`, { reason });
    return res.data;
  },

  async deleteCollection(id: string) {
    const res = await apiClient.delete<{ message: string }>(`/collections/${id}`);
    return res.data;
  },
};
