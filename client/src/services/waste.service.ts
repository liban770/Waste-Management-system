import { apiClient } from './apiClient';

export type MassUnit = 'KG' | 'TONNE';
export type HazardLevel = 'NON_HAZARDOUS' | 'LOW' | 'MODERATE' | 'HIGH' | 'CRITICAL';
export type DisposalMethod =
  | 'PENDING'
  | 'LANDFILL'
  | 'RECYCLING'
  | 'COMPOSTING'
  | 'INCINERATION'
  | 'SPECIAL_TREATMENT'
  | 'ENERGY_RECOVERY';

export interface WasteType {
  id: string;
  categoryId: string;
  name: string;
  code: string;
  description?: string | null;
  hazardLevel: HazardLevel;
  handlingInstructions?: string | null;
  defaultUnit: MassUnit;
  isSystem: boolean;
  organizationId?: string | null;
  category?: {
    id: string;
    name: string;
    code: string;
    colorHex: string;
    isHazardous: boolean;
    isRecyclable: boolean;
  };
  createdAt: string;
  updatedAt: string;
}

export interface WasteCategory {
  id: string;
  name: string;
  code: string;
  description?: string | null;
  colorHex: string;
  isHazardous: boolean;
  isRecyclable: boolean;
  isSystem: boolean;
  organizationId?: string | null;
  wasteTypes?: WasteType[];
  _count?: {
    wasteTypes: number;
    wasteRecords: number;
  };
  createdAt: string;
  updatedAt: string;
}

export interface WasteRecord {
  id: string;
  organizationId: string;
  wasteCategoryId: string;
  wasteTypeId?: string | null;
  collectionLocationId?: string | null;
  serviceAreaId?: string | null;
  recordedById?: string | null;
  recordNumber: string;
  quantity: number;
  unit: MassUnit;
  quantityKg: number;
  collectionDate: string;
  locationName?: string | null;
  disposalMethod: DisposalMethod;
  disposalFacility?: string | null;
  disposedAt?: string | null;
  disposalNotes?: string | null;
  notes?: string | null;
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
  collectionLocation?: {
    id: string;
    name: string;
    code: string;
    address: string;
  } | null;
  serviceArea?: {
    id: string;
    name: string;
    code: string;
  } | null;
  recordedBy?: {
    id: string;
    firstName: string;
    lastName: string;
    email: string;
  } | null;
  organization?: {
    id: string;
    name: string;
    type: string;
  };
  createdAt: string;
  updatedAt: string;
}

export interface WasteRecordListResponse {
  items: WasteRecord[];
  pagination: {
    page: number;
    pageSize: number;
    totalItems: number;
    totalPages: number;
  };
}

export interface WasteReportSummary {
  totals: {
    totalRecords: number;
    totalQuantityKg: number;
    totalQuantityTonnes: number;
    recyclableKg: number;
    divertedKg: number;
    diversionRatePercent: number;
    hazardousKg: number;
    hazardousCount: number;
    pendingDisposalCount: number;
    disposedCount: number;
  };
  byCategory: Array<{
    categoryId: string;
    categoryName: string;
    categoryCode: string;
    colorHex: string;
    isHazardous: boolean;
    isRecyclable: boolean;
    recordCount: number;
    totalKg: number;
    totalTonnes: number;
    percentage: number;
  }>;
  byDisposalMethod: Array<{
    method: DisposalMethod;
    recordCount: number;
    totalKg: number;
    totalTonnes: number;
    percentage: number;
  }>;
  byLocation: Array<{
    locationName: string;
    serviceAreaName: string | null;
    recordCount: number;
    totalKg: number;
    totalTonnes: number;
  }>;
}

export interface CreateWasteCategoryPayload {
  name: string;
  code: string;
  description?: string;
  colorHex?: string;
  isHazardous?: boolean;
  isRecyclable?: boolean;
}

export interface CreateWasteTypePayload {
  categoryId: string;
  name: string;
  code: string;
  description?: string;
  hazardLevel?: HazardLevel;
  handlingInstructions?: string;
  defaultUnit?: MassUnit;
}

export interface CreateWasteRecordPayload {
  recordNumber?: string;
  wasteCategoryId: string;
  wasteTypeId?: string | null;
  collectionLocationId?: string | null;
  serviceAreaId?: string | null;
  quantity: number;
  unit: MassUnit;
  collectionDate: string;
  locationName?: string;
  disposalMethod?: DisposalMethod;
  disposalFacility?: string;
  disposedAt?: string | null;
  disposalNotes?: string;
  notes?: string;
}

export interface UpdateWasteRecordPayload {
  quantity?: number;
  unit?: MassUnit;
  disposalMethod?: DisposalMethod;
  disposalFacility?: string | null;
  disposedAt?: string | null;
  disposalNotes?: string | null;
  notes?: string | null;
}

export const wasteService = {
  // Categories
  async getCategories(query?: { search?: string; isHazardous?: string; isRecyclable?: string }) {
    return apiClient.get<WasteCategory[]>('/waste/categories', {
      query: query as Record<string, string | number>,
    });
  },

  async createCategory(payload: CreateWasteCategoryPayload) {
    const res = await apiClient.post<WasteCategory>('/waste/categories', payload);
    return res.data;
  },

  async deleteCategory(id: string) {
    const res = await apiClient.delete<{ message: string }>(`/waste/categories/${id}`);
    return res.data;
  },

  // Types
  async getWasteTypes(query?: { categoryId?: string; hazardLevel?: string; search?: string }) {
    return apiClient.get<WasteType[]>('/waste/types', {
      query: query as Record<string, string | number>,
    });
  },

  async createWasteType(payload: CreateWasteTypePayload) {
    const res = await apiClient.post<WasteType>('/waste/types', payload);
    return res.data;
  },

  async deleteWasteType(id: string) {
    const res = await apiClient.delete<{ message: string }>(`/waste/types/${id}`);
    return res.data;
  },

  // Records
  async getWasteRecords(query?: {
    search?: string;
    wasteCategoryId?: string;
    disposalMethod?: string;
    page?: number;
    pageSize?: number;
  }) {
    return apiClient.get<WasteRecordListResponse>('/waste/records', {
      query: query as Record<string, string | number>,
    });
  },

  async createWasteRecord(payload: CreateWasteRecordPayload) {
    const res = await apiClient.post<WasteRecord>('/waste/records', payload);
    return res.data;
  },

  async updateWasteRecord(id: string, payload: UpdateWasteRecordPayload) {
    const res = await apiClient.patch<WasteRecord>(`/waste/records/${id}`, payload);
    return res.data;
  },

  async deleteWasteRecord(id: string) {
    const res = await apiClient.delete<{ message: string }>(`/waste/records/${id}`);
    return res.data;
  },

  // Reports
  async getReportSummary(query?: { startDate?: string; endDate?: string }) {
    return apiClient.get<WasteReportSummary>('/waste/reports/summary', {
      query: query as Record<string, string | number>,
    });
  },
};
