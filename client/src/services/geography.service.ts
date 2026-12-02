import { apiClient } from './apiClient';

export interface City {
  id: string;
  name: string;
  code: string;
  state?: string | null;
  country: string;
  districts?: District[];
  createdAt: string;
  updatedAt: string;
}

export interface District {
  id: string;
  cityId: string;
  name: string;
  code: string;
  city?: City;
  neighborhoods?: Neighborhood[];
  createdAt: string;
  updatedAt: string;
}

export interface Neighborhood {
  id: string;
  districtId: string;
  name: string;
  code: string;
  postalCode?: string | null;
  district?: District;
  createdAt: string;
  updatedAt: string;
}

export type ServiceAreaStatus = 'ACTIVE' | 'INACTIVE';

export interface ServiceArea {
  id: string;
  name: string;
  code: string;
  neighborhoodId?: string | null;
  neighborhood?: Neighborhood | null;
  organizationId: string;
  organization?: {
    id: string;
    name: string;
    type: string;
  };
  status: ServiceAreaStatus;
  _count?: {
    collectionLocations: number;
  };
  createdAt: string;
  updatedAt: string;
}

export type LocationType =
  | 'RESIDENTIAL_BIN'
  | 'COMMERCIAL_BIN'
  | 'PUBLIC_DUMPSTER'
  | 'RECYCLING_POINT'
  | 'TRANSFER_STATION';

export type LocationStatus = 'ACTIVE' | 'INACTIVE' | 'UNDER_MAINTENANCE';

export interface CollectionLocation {
  id: string;
  name: string;
  code: string;
  address: string;
  latitude: number;
  longitude: number;
  locationType: LocationType;
  status: LocationStatus;
  serviceAreaId: string;
  serviceArea?: {
    id: string;
    name: string;
    code: string;
  };
  organizationId: string;
  createdAt: string;
  updatedAt: string;
}

export interface CreateServiceAreaPayload {
  name: string;
  code: string;
  neighborhoodId?: string;
  status?: ServiceAreaStatus;
}

export interface CreateLocationPayload {
  name: string;
  code: string;
  address: string;
  latitude: number;
  longitude: number;
  locationType: LocationType;
  status?: LocationStatus;
  serviceAreaId: string;
}

export const geographyService = {
  // Cities & Hierarchy
  async getCities() {
    return apiClient.get<City[]>('/geography/cities');
  },

  async createCity(data: { name: string; code: string; state?: string; country?: string }) {
    const res = await apiClient.post<City>('/geography/cities', data);
    return res.data;
  },

  async createDistrict(data: { cityId: string; name: string; code: string }) {
    const res = await apiClient.post<District>('/geography/districts', data);
    return res.data;
  },

  async createNeighborhood(data: { districtId: string; name: string; code: string; postalCode?: string }) {
    const res = await apiClient.post<Neighborhood>('/geography/neighborhoods', data);
    return res.data;
  },

  // Service Areas
  async getServiceAreas(query?: { status?: string; search?: string }) {
    return apiClient.get<ServiceArea[]>('/geography/service-areas', {
      query: query as Record<string, string | number>,
    });
  },

  async getServiceArea(id: string) {
    const res = await apiClient.get<ServiceArea>(`/geography/service-areas/${id}`);
    return res.data;
  },

  async createServiceArea(payload: CreateServiceAreaPayload) {
    const res = await apiClient.post<ServiceArea>('/geography/service-areas', payload);
    return res.data;
  },

  async updateServiceArea(id: string, payload: Partial<CreateServiceAreaPayload>) {
    const res = await apiClient.patch<ServiceArea>(`/geography/service-areas/${id}`, payload);
    return res.data;
  },

  async deleteServiceArea(id: string) {
    const res = await apiClient.delete<{ message: string }>(`/geography/service-areas/${id}`);
    return res.data;
  },

  // Collection Locations
  async getLocations(query?: { serviceAreaId?: string; locationType?: string; status?: string; search?: string }) {
    return apiClient.get<CollectionLocation[]>('/geography/locations', {
      query: query as Record<string, string | number>,
    });
  },

  async getLocation(id: string) {
    const res = await apiClient.get<CollectionLocation>(`/geography/locations/${id}`);
    return res.data;
  },

  async createLocation(payload: CreateLocationPayload) {
    const res = await apiClient.post<CollectionLocation>('/geography/locations', payload);
    return res.data;
  },

  async updateLocation(id: string, payload: Partial<CreateLocationPayload>) {
    const res = await apiClient.patch<CollectionLocation>(`/geography/locations/${id}`, payload);
    return res.data;
  },

  async deleteLocation(id: string) {
    const res = await apiClient.delete<{ message: string }>(`/geography/locations/${id}`);
    return res.data;
  },
};
