import { apiClient } from './apiClient';
import type { ShiftType } from './employee.service';

export type AssignmentStatus = 'SCHEDULED' | 'DISPATCHED' | 'IN_PROGRESS' | 'COMPLETED' | 'CANCELLED';

export interface OperationalAssignment {
  id: string;
  organizationId: string;
  assignmentCode: string;
  title: string;
  assignmentDate: string;
  shiftType: ShiftType;
  startTime: string;
  endTime: string;
  status: AssignmentStatus;
  teamId?: string | null;
  driverId?: string | null;
  vehicleId?: string | null;
  routeId?: string | null;
  collectionRequestId?: string | null;
  dispatchedAt?: string | null;
  startedAt?: string | null;
  completedAt?: string | null;
  notes?: string | null;
  completionNotes?: string | null;
  team?: { id: string; teamCode: string; name: string; shiftType: ShiftType } | null;
  driver?: {
    id: string;
    employeeNumber: string;
    firstName: string;
    lastName: string;
    phone: string;
    licenseNumber?: string | null;
  } | null;
  vehicle?: {
    id: string;
    registrationNumber: string;
    make: string;
    model: string;
    status: string;
    capacityTonnes: number;
  } | null;
  route?: { id: string; code: string; name: string; startLocation: string; endLocation: string } | null;
  collectionRequest?: { id: string; requestNumber: string; status: string; locationSummary: string } | null;
  createdAt: string;
  updatedAt: string;
}

export interface AssignmentSummary {
  totalAssignments: number;
  activeCount: number;
  byStatus: Record<AssignmentStatus, number>;
}

export const assignmentService = {
  async getAssignments(query?: { search?: string; status?: string; date?: string }) {
    return apiClient.get<OperationalAssignment[]>('/assignments', {
      query: query as Record<string, string | number>,
    });
  },

  async getSummary() {
    return apiClient.get<AssignmentSummary>('/assignments/summary');
  },

  async createAssignment(payload: {
    title: string;
    assignmentDate: string;
    shiftType: ShiftType;
    startTime: string;
    endTime: string;
    teamId?: string | null;
    driverId?: string | null;
    vehicleId?: string | null;
    routeId?: string | null;
    notes?: string;
  }) {
    const res = await apiClient.post<OperationalAssignment>('/assignments', payload);
    return res.data;
  },

  async dispatch(id: string, notes?: string) {
    const res = await apiClient.post<OperationalAssignment>(`/assignments/${id}/dispatch`, { notes });
    return res.data;
  },

  async start(id: string, notes?: string) {
    const res = await apiClient.post<OperationalAssignment>(`/assignments/${id}/start`, { notes });
    return res.data;
  },

  async complete(id: string, notes?: string) {
    const res = await apiClient.post<OperationalAssignment>(`/assignments/${id}/complete`, { notes });
    return res.data;
  },

  async cancel(id: string, notes?: string) {
    const res = await apiClient.post<OperationalAssignment>(`/assignments/${id}/cancel`, { notes });
    return res.data;
  },

  async deleteAssignment(id: string) {
    const res = await apiClient.delete<{ message: string }>(`/assignments/${id}`);
    return res.data;
  },
};
