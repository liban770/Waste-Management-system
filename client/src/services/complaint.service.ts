import { apiClient } from './apiClient';

export type ComplaintCategory =
  | 'MISSED_COLLECTION'
  | 'ILLEGAL_DUMPING'
  | 'OVERFLOWING_BIN'
  | 'DAMAGED_BIN'
  | 'BILLING_DISPUTE'
  | 'HAZARDOUS_SPILL'
  | 'ODOR_NUISANCE'
  | 'STAFF_CONDUCT'
  | 'OTHER';

export type ComplaintSeverity = 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';

export type ComplaintStatus =
  | 'OPEN'
  | 'UNDER_INVESTIGATION'
  | 'ASSIGNED'
  | 'IN_PROGRESS'
  | 'RESOLVED'
  | 'CLOSED'
  | 'REJECTED';

export interface ComplaintComment {
  id: string;
  complaintId: string;
  comment: string;
  isInternal: boolean;
  author?: { id: string; firstName: string; lastName: string; email: string } | null;
  createdAt: string;
}

export interface Complaint {
  id: string;
  organizationId: string;
  ticketNumber: string;
  category: ComplaintCategory;
  severity: ComplaintSeverity;
  status: ComplaintStatus;
  isIllegalDumping: boolean;
  title: string;
  description: string;
  reporterName: string;
  reporterPhone?: string | null;
  reporterEmail?: string | null;
  locationAddress: string;
  latitude?: number | null;
  longitude?: number | null;
  evidencePhotoUrl?: string | null;
  resolutionNotes?: string | null;
  resolvedAt?: string | null;
  closedAt?: string | null;
  assignedEmployee?: {
    id: string;
    employeeNumber: string;
    firstName: string;
    lastName: string;
    position: string;
  } | null;
  assignedTeam?: { id: string; teamCode: string; name: string } | null;
  serviceArea?: { id: string; name: string; code: string } | null;
  comments?: ComplaintComment[];
  _count?: { comments: number };
  createdAt: string;
  updatedAt: string;
}

export interface ComplaintSummary {
  total: number;
  openCount: number;
  inProgressCount: number;
  resolvedCount: number;
  illegalDumpingCount: number;
  criticalOpenCount: number;
  resolutionRatePercent: number;
}

export const complaintService = {
  async getComplaints(query?: {
    search?: string;
    status?: string;
    category?: string;
    severity?: string;
    isIllegalDumping?: string;
  }) {
    return apiClient.get<Complaint[]>('/complaints', {
      query: query as Record<string, string | number>,
    });
  },

  async getSummary() {
    return apiClient.get<ComplaintSummary>('/complaints/summary');
  },

  async getComplaint(id: string) {
    const res = await apiClient.get<Complaint>(`/complaints/${id}`);
    return res.data;
  },

  async createComplaint(payload: {
    category: ComplaintCategory;
    severity: ComplaintSeverity;
    isIllegalDumping?: boolean;
    title: string;
    description: string;
    reporterName: string;
    reporterPhone?: string;
    reporterEmail?: string;
    locationAddress: string;
    latitude?: number | null;
    longitude?: number | null;
  }) {
    const res = await apiClient.post<Complaint>('/complaints', payload);
    return res.data;
  },

  async assignComplaint(
    id: string,
    payload: { assignedEmployeeId?: string | null; assignedTeamId?: string | null; notes?: string }
  ) {
    const res = await apiClient.post<Complaint>(`/complaints/${id}/assign`, payload);
    return res.data;
  },

  async transitionStatus(id: string, payload: { status: ComplaintStatus; resolutionNotes?: string }) {
    const res = await apiClient.post<Complaint>(`/complaints/${id}/status`, payload);
    return res.data;
  },

  async addComment(id: string, payload: { comment: string; isInternal?: boolean }) {
    const res = await apiClient.post<ComplaintComment>(`/complaints/${id}/comments`, payload);
    return res.data;
  },

  async deleteComplaint(id: string) {
    const res = await apiClient.delete<{ message: string }>(`/complaints/${id}`);
    return res.data;
  },
};
