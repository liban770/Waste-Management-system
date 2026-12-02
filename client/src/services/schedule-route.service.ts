import { apiClient } from './apiClient';

export type RouteStatus = 'ACTIVE' | 'IN_PROGRESS' | 'COMPLETED' | 'INACTIVE' | 'ARCHIVED';
export type RouteRunStatus = 'PLANNED' | 'IN_PROGRESS' | 'COMPLETED' | 'ABORTED';
export type ScheduleFrequency = 'DAILY' | 'WEEKLY' | 'BIWEEKLY' | 'MONTHLY' | 'ONE_TIME';
export type ScheduleTargetType = 'NEIGHBORHOOD' | 'SERVICE_AREA' | 'CUSTOMER' | 'ROUTE';
export type ScheduleStatus = 'ACTIVE' | 'PAUSED' | 'COMPLETED' | 'CANCELLED';

export interface RouteStop {
  id: string;
  routeId: string;
  stopOrder: number;
  name: string;
  address: string;
  collectionLocationId?: string | null;
  customerId?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  estimatedArrivalMin?: number | null;
  notes?: string | null;
}

export interface RouteRun {
  id: string;
  organizationId: string;
  routeId: string;
  runDate: string;
  status: RouteRunStatus;
  teamName?: string | null;
  driverName?: string | null;
  vehiclePlate?: string | null;
  stopsCompleted: number;
  totalStops: number;
  actualDistanceKm?: number | null;
  actualDurationMin?: number | null;
  startedAt?: string | null;
  completedAt?: string | null;
  notes?: string | null;
}

export interface CollectionRoute {
  id: string;
  organizationId: string;
  code: string;
  name: string;
  description?: string | null;
  startLocation: string;
  endLocation: string;
  serviceAreaId?: string | null;
  neighborhoodId?: string | null;
  assignedTeamName?: string | null;
  assignedDriverName?: string | null;
  assignedVehiclePlate?: string | null;
  estimatedDistanceKm?: number | null;
  estimatedDurationMin?: number | null;
  status: RouteStatus;
  serviceArea?: { id: string; name: string; code: string } | null;
  neighborhood?: { id: string; name: string; code: string } | null;
  stops: RouteStop[];
  runs: RouteRun[];
  _count?: { stops: number; runs: number; schedules: number };
  createdAt: string;
  updatedAt: string;
}

export interface CollectionSchedule {
  id: string;
  organizationId: string;
  scheduleCode: string;
  title: string;
  description?: string | null;
  frequency: ScheduleFrequency;
  targetType: ScheduleTargetType;
  status: ScheduleStatus;
  daysOfWeek: number[];
  dayOfMonth?: number | null;
  startTime: string;
  endTime: string;
  effectiveFrom: string;
  effectiveTo?: string | null;
  routeId?: string | null;
  customerId?: string | null;
  neighborhoodId?: string | null;
  serviceAreaId?: string | null;
  wasteCategoryId?: string | null;
  assignedTeamName?: string | null;
  assignedDriverName?: string | null;
  assignedVehiclePlate?: string | null;
  notes?: string | null;
  route?: { id: string; code: string; name: string } | null;
  customer?: { id: string; customerNumber: string; name: string } | null;
  neighborhood?: { id: string; name: string; code: string } | null;
  serviceArea?: { id: string; name: string; code: string } | null;
  wasteCategory?: { id: string; name: string; code: string; colorHex: string } | null;
  createdAt: string;
  updatedAt: string;
}

export interface ScheduleCalendarDay {
  date: string;
  dayOfWeek: number;
  events: Array<{
    scheduleId: string;
    scheduleCode: string;
    title: string;
    frequency: ScheduleFrequency;
    startTime: string;
    endTime: string;
    routeName: string | null;
    assignedTeamName: string | null;
    assignedVehiclePlate: string | null;
    wasteCategoryName: string | null;
    wasteCategoryColor: string | null;
  }>;
}

export const routeService = {
  async getRoutes(query?: { search?: string; status?: string }) {
    return apiClient.get<CollectionRoute[]>('/routes', {
      query: query as Record<string, string | number>,
    });
  },

  async createRoute(payload: {
    code: string;
    name: string;
    description?: string;
    startLocation: string;
    endLocation: string;
    serviceAreaId?: string | null;
    assignedTeamName?: string | null;
    assignedDriverName?: string | null;
    assignedVehiclePlate?: string | null;
    estimatedDistanceKm?: number | null;
    estimatedDurationMin?: number | null;
  }) {
    const res = await apiClient.post<CollectionRoute>('/routes', payload);
    return res.data;
  },

  async deleteRoute(id: string) {
    const res = await apiClient.delete<{ message: string }>(`/routes/${id}`);
    return res.data;
  },

  async addStop(
    routeId: string,
    payload: { name: string; address: string; estimatedArrivalMin?: number | null; notes?: string }
  ) {
    const res = await apiClient.post<RouteStop>(`/routes/${routeId}/stops`, payload);
    return res.data;
  },

  async deleteStop(routeId: string, stopId: string) {
    const res = await apiClient.delete<{ message: string }>(`/routes/${routeId}/stops/${stopId}`);
    return res.data;
  },

  async startRun(routeId: string, payload?: { status?: 'PLANNED' | 'IN_PROGRESS'; notes?: string }) {
    const res = await apiClient.post<RouteRun>(`/routes/${routeId}/runs`, payload ?? { status: 'IN_PROGRESS' });
    return res.data;
  },

  async updateRun(
    routeId: string,
    runId: string,
    payload: {
      status?: RouteRunStatus;
      stopsCompleted?: number;
      actualDistanceKm?: number | null;
      actualDurationMin?: number | null;
      notes?: string;
    }
  ) {
    const res = await apiClient.patch<RouteRun>(`/routes/${routeId}/runs/${runId}`, payload);
    return res.data;
  },
};

export const scheduleService = {
  async getSchedules(query?: { search?: string; status?: string; frequency?: string }) {
    return apiClient.get<CollectionSchedule[]>('/schedules', {
      query: query as Record<string, string | number>,
    });
  },

  async getCalendar(days = 7) {
    return apiClient.get<ScheduleCalendarDay[]>('/schedules/calendar', {
      query: { days },
    });
  },

  async createSchedule(payload: {
    scheduleCode?: string;
    title: string;
    description?: string;
    frequency: ScheduleFrequency;
    targetType: ScheduleTargetType;
    daysOfWeek?: number[];
    dayOfMonth?: number | null;
    startTime: string;
    endTime: string;
    routeId?: string | null;
    customerId?: string | null;
    wasteCategoryId?: string | null;
    assignedTeamName?: string | null;
    assignedDriverName?: string | null;
    assignedVehiclePlate?: string | null;
  }) {
    const res = await apiClient.post<CollectionSchedule>('/schedules', payload);
    return res.data;
  },

  async updateSchedule(id: string, payload: { status?: ScheduleStatus; startTime?: string; endTime?: string }) {
    const res = await apiClient.patch<CollectionSchedule>(`/schedules/${id}`, payload);
    return res.data;
  },

  async deleteSchedule(id: string) {
    const res = await apiClient.delete<{ message: string }>(`/schedules/${id}`);
    return res.data;
  },
};
