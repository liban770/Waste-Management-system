import { screen } from '@testing-library/react';
import { mockHealthFetch, renderApp } from '@/test/test-utils';
import { setStoredToken } from '@/services/apiClient';
import { formatUptime } from '../utils/formatUptime';
import type { SuperAdminDashboardData, MunicipalDashboardData, CompanyDashboardData } from '@/services/dashboard.service';

const mockSuperAdminDashboard: SuperAdminDashboardData = {
  role: 'SUPER_ADMIN',
  overview: {
    totalOrganizations: 15,
    totalMunicipalities: 6,
    totalPrivateCompanies: 9,
    totalUsers: 84,
    totalRoles: 9,
    totalAuditLogs: 142,
  },
  organizationsByStatus: {
    pending: 3,
    active: 11,
    suspended: 1,
    rejected: 0,
  },
  recentOrganizations: [
    {
      id: 'o1',
      name: 'Metro City Sanitation Board',
      type: 'MUNICIPALITY',
      status: 'ACTIVE',
      city: 'Metro City',
      createdAt: '2026-11-25T00:00:00.000Z',
    },
  ],
  recentActivity: [
    {
      id: 'a1',
      action: 'AUTH_LOGIN',
      entity: 'User',
      entityId: 'u1',
      createdAt: '2026-11-26T10:00:00.000Z',
      userEmail: 'superadmin@ecotrack.gov',
    },
  ],
  platformTrends: {
    monthlyCollections: [
      { month: 'Jun', tonnes: 1420 },
      { month: 'Jul', tonnes: 1580 },
    ],
    wasteDistribution: [
      { category: 'Organic', percentage: 42 },
      { category: 'Plastic', percentage: 22 },
    ],
  },
};

const mockMunicipalDashboard: MunicipalDashboardData = {
  role: 'MUNICIPALITY',
  organization: {
    id: 'm1',
    name: 'Metro City Sanitation Board',
    status: 'ACTIVE',
    city: 'Metro City',
  },
  overview: {
    totalEmployees: 24,
    activeDistricts: 12,
    activeNeighborhoods: 48,
    totalWasteCollectedTonnes: 1250,
    activeCollectionTeams: 8,
    availableVehicles: 15,
    pendingCollections: 6,
    unresolvedComplaints: 3,
  },
  collectionPerformance: {
    completionRate: 94.6,
    onTimeRate: 91.2,
  },
  wasteTrends: [{ month: 'Nov', tonnes: 235 }],
  statusDistribution: [{ status: 'Completed', count: 184 }],
  categoryDistribution: [{ category: 'Organic', tonnes: 550, percentage: 44 }],
};

const mockCompanyDashboard: CompanyDashboardData = {
  role: 'PRIVATE_COMPANY',
  organization: {
    id: 'c1',
    name: 'CleanFuture Waste Solutions',
    status: 'ACTIVE',
    city: 'Clean Valley',
  },
  overview: {
    totalCustomers: 340,
    activeSubscriptions: 295,
    totalEmployees: 18,
    totalVehicles: 10,
    pendingRequests: 8,
    completedCollections: 412,
    outstandingInvoices: 14,
    monthlyRevenueUsd: 48500,
  },
  performance: {
    completionRate: 97.4,
    customerSatisfaction: 96.0,
  },
  monthlyRevenueTrends: [{ month: 'Nov', revenue: 48500 }],
  collectionTrends: [{ month: 'Nov', count: 412 }],
  categoryDistribution: [{ category: 'Commercial Waste', percentage: 38 }],
};

function setupDashboardMockFetch(dashboardData?: unknown, userRole = 'superadmin') {
  return vi.fn(async (input: RequestInfo | URL) => {
    const url = String(input);

    if (url.endsWith('/health/ready')) {
      return new Response(
        JSON.stringify({
          success: true,
          data: {
            status: 'ok',
            timestamp: '2026-01-01T10:00:00.000Z',
            checks: { database: { status: 'up', latencyMs: 3 } },
          },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      );
    }

    if (url.endsWith('/health')) {
      return new Response(
        JSON.stringify({
          success: true,
          data: {
            status: 'ok',
            service: 'ecotrack-api',
            version: '0.1.0',
            environment: 'test',
            startedAt: '2026-01-01T09:00:00.000Z',
            uptimeSeconds: 3725,
            timestamp: '2026-01-01T10:00:00.000Z',
          },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      );
    }

    if (url.endsWith('/auth/me')) {
      if (userRole === 'superadmin') {
        return new Response(
          JSON.stringify({
            success: true,
            data: {
              id: 'u1',
              email: 'superadmin@ecotrack.gov',
              firstName: 'Super',
              lastName: 'Admin',
              isSuperAdmin: true,
              permissions: ['organizations:view', 'roles:view'],
            },
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        );
      }

      if (userRole === 'municipal') {
        return new Response(
          JSON.stringify({
            success: true,
            data: {
              id: 'u2',
              email: 'municipal.admin@metrocity.gov',
              firstName: 'Municipal',
              lastName: 'Admin',
              isSuperAdmin: false,
              activeOrganization: {
                id: 'm1',
                name: 'Metro City Sanitation Board',
                type: 'MUNICIPALITY',
                status: 'ACTIVE',
                roleTitle: 'Municipal Administrator',
              },
            },
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        );
      }

      if (userRole === 'company') {
        return new Response(
          JSON.stringify({
            success: true,
            data: {
              id: 'u3',
              email: 'company.admin@cleanfuture.com',
              firstName: 'Company',
              lastName: 'Admin',
              isSuperAdmin: false,
              activeOrganization: {
                id: 'c1',
                name: 'CleanFuture Waste Solutions',
                type: 'PRIVATE_COMPANY',
                status: 'ACTIVE',
                roleTitle: 'Company Administrator',
              },
            },
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        );
      }
    }

    if (url.endsWith('/dashboard')) {
      return new Response(
        JSON.stringify({
          success: true,
          data: dashboardData ?? mockSuperAdminDashboard,
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      );
    }

    return new Response(JSON.stringify({ success: false }), { status: 404 });
  });
}

describe('DashboardPage', () => {
  afterEach(() => {
    setStoredToken(null);
    vi.unstubAllGlobals();
  });

  it('displays live API and database status from the Health API', async () => {
    vi.stubGlobal('fetch', mockHealthFetch());
    renderApp('/');

    expect(await screen.findByText('v0.1.0 · test')).toBeInTheDocument();
    expect(await screen.findByText('PostgreSQL · 3 ms')).toBeInTheDocument();
    expect(screen.getByText('1h 2m')).toBeInTheDocument();
    expect(await screen.findByText('All systems operational')).toBeInTheDocument();
  });

  it('reports a degraded database when readiness returns 503', async () => {
    vi.stubGlobal('fetch', mockHealthFetch({ dbUp: false }));
    renderApp('/');

    expect(await screen.findByText('Database unavailable')).toBeInTheDocument();
  });

  it('shows an error alert when the API is unreachable', async () => {
    vi.stubGlobal('fetch', mockHealthFetch({ apiUp: false }));
    renderApp('/');

    expect(await screen.findByText('Cannot reach the EcoTrack API')).toBeInTheDocument();
    expect(await screen.findByText('API offline')).toBeInTheDocument();
  });

  it('renders Super Administrator analytics dashboard with platform aggregates', async () => {
    setStoredToken('mock.token');
    vi.stubGlobal('fetch', setupDashboardMockFetch(mockSuperAdminDashboard, 'superadmin'));
    renderApp('/');

    expect(await screen.findByText('Total Organizations')).toBeInTheDocument();
    expect(await screen.findByText('15')).toBeInTheDocument();
    expect(screen.getByText('Platform Users')).toBeInTheDocument();
    expect(screen.getByText('84')).toBeInTheDocument();
    expect(screen.getByText('Monthly Platform Waste Collection')).toBeInTheDocument();
    expect(screen.getByText('Waste Category Breakdown')).toBeInTheDocument();
  });

  it('renders Municipal analytics dashboard for Municipal Admin', async () => {
    setStoredToken('mock.token');
    vi.stubGlobal('fetch', setupDashboardMockFetch(mockMunicipalDashboard, 'municipal'));
    renderApp('/');

    expect(await screen.findByText('Metro City Sanitation Board')).toBeInTheDocument();
    expect(await screen.findByText('Service Coverage')).toBeInTheDocument();
    expect(screen.getByText('12 Districts')).toBeInTheDocument();
    expect(screen.getByText('Waste Collected')).toBeInTheDocument();
    expect(screen.getByText('1250 tonnes')).toBeInTheDocument();
    expect(screen.getByText('94.6%')).toBeInTheDocument();
  });

  it('renders Private Company analytics dashboard for Company Admin', async () => {
    setStoredToken('mock.token');
    vi.stubGlobal('fetch', setupDashboardMockFetch(mockCompanyDashboard, 'company'));
    renderApp('/');

    expect(await screen.findByText('CleanFuture Waste Solutions')).toBeInTheDocument();
    expect(await screen.findByText('Monthly Revenue')).toBeInTheDocument();
    expect(screen.getByText('$48,500')).toBeInTheDocument();
    expect(screen.getByText('Customer Accounts')).toBeInTheDocument();
    expect(screen.getByText('340')).toBeInTheDocument();
    expect(screen.getByText('Completed Collections')).toBeInTheDocument();
    expect(screen.getAllByText('412').length).toBeGreaterThanOrEqual(1);
  });
});

describe('formatUptime', () => {
  it.each([
    [0, '0s'],
    [45, '45s'],
    [125, '2m 5s'],
    [3725, '1h 2m'],
    [190_000, '2d 4h'],
    [-5, '0s'],
  ])('formats %d seconds as %s', (input, expected) => {
    expect(formatUptime(input)).toBe(expected);
  });
});
