import { apiClient, getStoredToken } from './apiClient';

export type ExportReportType = 'waste' | 'collections' | 'financial' | 'fleet' | 'complaints' | 'contracts';
export type ExportFormat = 'csv' | 'json';

export interface ReportFilters {
  from?: string;
  to?: string;
}

export interface ExecutiveReport {
  generatedAt: string;
  period: { from: string | null; to: string | null };
  waste: {
    recordCount: number;
    totalKg: number;
    totalTonnes: number;
    divertedKg: number;
    hazardousKg: number;
    diversionRatePercent: number;
    byCategory: Array<{ name: string; colorHex: string; totalKg: number }>;
    byDisposalMethod: Array<{ method: string; totalKg: number }>;
  };
  operations: {
    totalCollections: number;
    completedCollections: number;
    completionRatePercent: number;
    totalRouteRuns: number;
    totalDistanceKm: number;
  };
  fleet: {
    totalVehicles: number;
    operationalVehicles: number;
    maintenanceSpendUsd: number;
    fuelLiters: number;
    fuelSpendUsd: number;
    totalFleetCostUsd: number;
  };
  workforce: {
    activeEmployees: number;
    activeTeams: number;
    expiringLicenses60d: number;
  };
  financial: {
    activeContracts: number;
    mrrUsd: number;
    arrUsd: number;
    totalBilledUsd: number;
    totalCollectedUsd: number;
    outstandingBalanceUsd: number;
    overdueBalanceUsd: number;
    collectionRatePercent: number;
    paymentsByMethod: Record<string, number>;
  };
  complaints: {
    totalComplaints: number;
    illegalDumpingCount: number;
    resolvedComplaints: number;
    resolutionRatePercent: number;
  };
}

export interface FinancialReport {
  aging: {
    currentUsd: number;
    days1To30Usd: number;
    days31To60Usd: number;
    days60PlusUsd: number;
  };
  paymentsByMethod: Record<string, number>;
  customerBalances: Array<{
    customerId: string;
    customerNumber: string;
    name: string;
    totalBilledUsd: number;
    totalPaidUsd: number;
    balanceDueUsd: number;
  }>;
  invoiceCount: number;
}

export interface FleetReportItem {
  id: string;
  registrationNumber: string;
  vehicleType: string;
  make: string;
  model: string;
  status: string;
  capacityTonnes: number;
  odometerKm: number;
  dispatchCount: number;
  maintenanceCount: number;
  maintenanceCostUsd: number;
  fuelLiters: number;
  fuelCostUsd: number;
  totalOperatingCostUsd: number;
}

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL as string | undefined) ?? '/api/v1';

export const reportService = {
  async getExecutiveReport(filters?: ReportFilters) {
    return apiClient.get<ExecutiveReport>('/reports/executive', {
      query: filters as Record<string, string>,
    });
  },

  async getFinancialReport(filters?: ReportFilters) {
    return apiClient.get<FinancialReport>('/reports/financial', {
      query: filters as Record<string, string>,
    });
  },

  async getFleetReport(filters?: ReportFilters) {
    return apiClient.get<FleetReportItem[]>('/reports/fleet', {
      query: filters as Record<string, string>,
    });
  },

  async downloadExport(reportType: ExportReportType, format: ExportFormat, filters?: ReportFilters) {
    const params = new URLSearchParams({ reportType, format });
    if (filters?.from) params.set('from', filters.from);
    if (filters?.to) params.set('to', filters.to);

    const token = getStoredToken();
    const res = await fetch(`${API_BASE_URL}/reports/export?${params.toString()}`, {
      method: 'GET',
      credentials: 'include',
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });

    if (!res.ok) {
      throw new Error(`Export failed (${res.status})`);
    }

    const content = await res.text();
    const stamp = new Date().toISOString().slice(0, 10);
    const filename = `ecotrack-${reportType}-report-${stamp}.${format}`;

    if (typeof window !== 'undefined' && typeof URL.createObjectURL === 'function') {
      const blob = new Blob([content], {
        type: format === 'csv' ? 'text/csv;charset=utf-8' : 'application/json;charset=utf-8',
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    }

    return { filename, size: content.length };
  },
};
