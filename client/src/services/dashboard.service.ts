import { apiClient } from './apiClient';

export interface SuperAdminDashboardData {
  role: 'SUPER_ADMIN';
  overview: {
    totalOrganizations: number;
    totalMunicipalities: number;
    totalPrivateCompanies: number;
    totalUsers: number;
    totalRoles: number;
    totalAuditLogs: number;
  };
  organizationsByStatus: {
    pending: number;
    active: number;
    suspended: number;
    rejected: number;
  };
  recentOrganizations: Array<{
    id: string;
    name: string;
    type: string;
    status: string;
    city: string | null;
    createdAt: string;
  }>;
  recentActivity: Array<{
    id: string;
    action: string;
    entity: string;
    entityId: string | null;
    createdAt: string;
    userEmail: string | null;
  }>;
  platformTrends: {
    monthlyCollections: Array<{ month: string; tonnes: number }>;
    wasteDistribution: Array<{ category: string; percentage: number }>;
  };
}

export interface MunicipalDashboardData {
  role: 'MUNICIPALITY';
  organization: {
    id: string;
    name: string;
    status: string;
    city: string | null;
  };
  overview: {
    totalEmployees: number;
    activeDistricts: number;
    activeNeighborhoods: number;
    totalWasteCollectedTonnes: number;
    activeCollectionTeams: number;
    availableVehicles: number;
    pendingCollections: number;
    unresolvedComplaints: number;
  };
  collectionPerformance: {
    completionRate: number;
    onTimeRate: number;
  };
  wasteTrends: Array<{ month: string; tonnes: number }>;
  statusDistribution: Array<{ status: string; count: number }>;
  categoryDistribution: Array<{ category: string; tonnes: number; percentage: number }>;
}

export interface CompanyDashboardData {
  role: 'PRIVATE_COMPANY';
  organization: {
    id: string;
    name: string;
    status: string;
    city: string | null;
  };
  overview: {
    totalCustomers: number;
    activeSubscriptions: number;
    totalEmployees: number;
    totalVehicles: number;
    pendingRequests: number;
    completedCollections: number;
    outstandingInvoices: number;
    monthlyRevenueUsd: number;
  };
  performance: {
    completionRate: number;
    customerSatisfaction: number;
  };
  monthlyRevenueTrends: Array<{ month: string; revenue: number }>;
  collectionTrends: Array<{ month: string; count: number }>;
  categoryDistribution: Array<{ category: string; percentage: number }>;
}

export type DashboardData =
  | SuperAdminDashboardData
  | MunicipalDashboardData
  | CompanyDashboardData;

export const dashboardService = {
  async getDashboard() {
    return apiClient.get<DashboardData>('/dashboard');
  },
};
