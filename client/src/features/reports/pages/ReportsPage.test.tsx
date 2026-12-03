import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderApp } from '@/test/test-utils';
import { setStoredToken } from '@/services/apiClient';
import type { ExecutiveReport, FinancialReport, FleetReportItem } from '@/services/report.service';

const mockExecutive: ExecutiveReport = {
  generatedAt: '2026-12-03T10:00:00.000Z',
  period: { from: null, to: null },
  waste: {
    recordCount: 4,
    totalKg: 4200,
    totalTonnes: 4.2,
    divertedKg: 2800,
    hazardousKg: 100,
    diversionRatePercent: 66.7,
    byCategory: [
      { name: 'Plastic', colorHex: '#3b82f6', totalKg: 2800 },
      { name: 'Organic', colorHex: '#10b981', totalKg: 1400 },
    ],
    byDisposalMethod: [{ method: 'RECYCLING', totalKg: 2800 }],
  },
  operations: {
    totalCollections: 6,
    completedCollections: 5,
    completionRatePercent: 83.3,
    totalRouteRuns: 3,
    totalDistanceKm: 92.5,
  },
  fleet: {
    totalVehicles: 2,
    operationalVehicles: 2,
    maintenanceSpendUsd: 350,
    fuelLiters: 240,
    fuelSpendUsd: 312,
    totalFleetCostUsd: 662,
  },
  workforce: {
    activeEmployees: 6,
    activeTeams: 2,
    expiringLicenses60d: 0,
  },
  financial: {
    activeContracts: 2,
    mrrUsd: 900,
    arrUsd: 10800,
    totalBilledUsd: 1085.76,
    totalCollectedUsd: 772,
    outstandingBalanceUsd: 313.76,
    overdueBalanceUsd: 0,
    collectionRatePercent: 71.1,
    paymentsByMethod: { BANK_TRANSFER: 522, MOBILE_MONEY: 250 },
  },
  complaints: {
    totalComplaints: 2,
    illegalDumpingCount: 0,
    resolvedComplaints: 1,
    resolutionRatePercent: 50,
  },
};

const mockFinancial: FinancialReport = {
  aging: { currentUsd: 313.76, days1To30Usd: 0, days31To60Usd: 0, days60PlusUsd: 0 },
  paymentsByMethod: { BANK_TRANSFER: 522, MOBILE_MONEY: 250 },
  customerBalances: [
    {
      customerId: 'cust-1',
      customerNumber: 'CUST-PVT-001',
      name: 'Grand View Towers',
      totalBilledUsd: 1085.76,
      totalPaidUsd: 772,
      balanceDueUsd: 313.76,
    },
  ],
  invoiceCount: 2,
};

const mockFleet: FleetReportItem[] = [
  {
    id: 'veh-1',
    registrationNumber: 'KDD 412T',
    vehicleType: 'COMPACTOR_TRUCK',
    make: 'Isuzu',
    model: 'FVR 90',
    status: 'ASSIGNED',
    capacityTonnes: 12,
    odometerKm: 42500,
    dispatchCount: 4,
    maintenanceCount: 1,
    maintenanceCostUsd: 350,
    fuelLiters: 240,
    fuelCostUsd: 312,
    totalOperatingCostUsd: 662,
  },
];

function setupReportsMockFetch() {
  return vi.fn(async (input: RequestInfo | URL) => {
    const url = String(input);

    if (url.endsWith('/auth/me')) {
      return new Response(
        JSON.stringify({
          success: true,
          data: {
            id: 'u-cf',
            email: 'company.admin@cleanfuture.com',
            firstName: 'Marcus',
            lastName: 'Vance',
            isSuperAdmin: false,
            permissions: ['reports:view', 'reports:export'],
          },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    }

    if (url.includes('/reports/executive')) {
      return new Response(JSON.stringify({ success: true, data: mockExecutive }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    if (url.includes('/reports/financial')) {
      return new Response(JSON.stringify({ success: true, data: mockFinancial }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    if (url.includes('/reports/fleet')) {
      return new Response(JSON.stringify({ success: true, data: mockFleet }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    if (url.includes('/reports/export')) {
      return new Response('Invoice Number,Customer Name\nINV-CF-2026-001,Grand View Towers', {
        status: 200,
        headers: { 'Content-Type': 'text/csv; charset=utf-8' },
      });
    }

    return new Response(JSON.stringify({ success: true, data: [] }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  });
}

describe('ReportsPage & Export Center UI', () => {
  beforeEach(() => {
    setStoredToken('mock.token');
    vi.stubGlobal('fetch', setupReportsMockFetch());
  });

  afterEach(() => {
    setStoredToken(null);
    vi.restoreAllMocks();
  });

  it('renders executive analytics, financial aging, fleet cost table, and exports CSV', async () => {
    const user = userEvent.setup();
    renderApp('/reports');

    expect(await screen.findByRole('heading', { name: /Reporting & Analytics/i })).toBeInTheDocument();
    expect(await screen.findByText('4.2 t')).toBeInTheDocument();
    expect(screen.getByText('66.7% landfill diversion rate')).toBeInTheDocument();

    // Switch to Financial & Aging tab
    await user.click(screen.getByRole('button', { name: /Financial & Aging/i }));
    expect(await screen.findByText('Grand View Towers')).toBeInTheDocument();

    // Switch to Fleet Cost Analysis tab
    await user.click(screen.getByRole('button', { name: /Fleet Cost Analysis/i }));
    expect(await screen.findByText('KDD 412T')).toBeInTheDocument();

    // Switch to Export Center and trigger CSV download
    await user.click(screen.getAllByRole('button', { name: /^Export Center$/i })[0]!);
    const csvButtons = await screen.findAllByRole('button', { name: /Export CSV/i });
    await user.click(csvButtons[0]!);
    expect(await screen.findByText(/Downloaded ecotrack-waste-report-/i)).toBeInTheDocument();
  });
});
