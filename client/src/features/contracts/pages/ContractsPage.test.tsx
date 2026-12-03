import { screen, fireEvent } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderApp } from '@/test/test-utils';
import { setStoredToken } from '@/services/apiClient';
import type { ServicePlan, CustomerContract, ContractSummary } from '@/services/contract.service';

const mockPlans: ServicePlan[] = [
  {
    id: 'plan-1',
    organizationId: 'org-cf',
    planCode: 'PLAN-CF-COM-PRO',
    name: 'Commercial Recycling Pro',
    description: 'Twice-weekly commercial sorted recyclables pickup.',
    targetCustomerType: 'COMMERCIAL',
    pickupFrequency: 'TWICE_WEEKLY',
    pickupsPerPeriod: 8,
    includedWeightKg: 2500,
    billingCycle: 'MONTHLY',
    priceUsd: 450,
    overageRatePerKg: 0.12,
    currency: 'USD',
    isActive: true,
    _count: { contracts: 1 },
    createdAt: '2026-12-01T00:00:00.000Z',
    updatedAt: '2026-12-01T00:00:00.000Z',
  },
];

const mockContracts: CustomerContract[] = [
  {
    id: 'ctr-1',
    organizationId: 'org-cf',
    contractNumber: 'CTR-CF-2026-001',
    customerId: 'cust-1',
    customer: {
      id: 'cust-1',
      customerNumber: 'CUST-PVT-001',
      name: 'Grand View Towers',
      type: 'COMMERCIAL',
      phone: '+254-722-100200',
    },
    servicePlanId: 'plan-1',
    servicePlan: {
      id: 'plan-1',
      planCode: 'PLAN-CF-COM-PRO',
      name: 'Commercial Recycling Pro',
      billingCycle: 'MONTHLY',
      pickupFrequency: 'TWICE_WEEKLY',
      priceUsd: 450,
      includedWeightKg: 2500,
    },
    title: 'Grand View Towers — Commercial Recycling Annual Subscription',
    status: 'ACTIVE',
    billingCycle: 'MONTHLY',
    pickupFrequency: 'TWICE_WEEKLY',
    cyclePriceUsd: 450,
    monthlyEquivalentUsd: 450,
    currency: 'USD',
    startDate: '2026-01-01T00:00:00.000Z',
    endDate: '2027-01-01T00:00:00.000Z',
    autoRenew: true,
    renewalCount: 0,
    slaResponseHours: 12,
    _count: { events: 1 },
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
  },
];

const mockSummary: ContractSummary = {
  totalPlans: 1,
  activePlans: 1,
  totalContracts: 1,
  activeContracts: 1,
  pausedContracts: 0,
  draftContracts: 0,
  expiredContracts: 0,
  cancelledContracts: 0,
  expiringWithin30Days: 1,
  monthlyRecurringRevenueUsd: 450,
  annualizedRunRateUsd: 5400,
};

function setupContractsMockFetch() {
  let plansState = [...mockPlans];
  let contractsState = [...mockContracts];

  return vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    const method = init?.method ?? 'GET';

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
            permissions: ['contracts:view', 'contracts:manage', 'customers:view'],
          },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    }

    if (url.includes('/contracts/summary')) {
      return new Response(JSON.stringify({ success: true, data: mockSummary }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    if (url.includes('/contracts/plans') && method === 'POST') {
      const body = JSON.parse(String(init?.body ?? '{}'));
      const created: ServicePlan = {
        id: 'plan-2',
        organizationId: 'org-cf',
        planCode: body.planCode || 'PLAN-2026-2222',
        name: body.name,
        description: body.description,
        targetCustomerType: body.targetCustomerType || 'INDUSTRIAL',
        pickupFrequency: body.pickupFrequency || 'DAILY',
        pickupsPerPeriod: body.pickupsPerPeriod || 30,
        includedWeightKg: body.includedWeightKg ?? 5000,
        billingCycle: body.billingCycle || 'MONTHLY',
        priceUsd: body.priceUsd ?? 800,
        overageRatePerKg: body.overageRatePerKg ?? 0.1,
        currency: 'USD',
        isActive: true,
        _count: { contracts: 0 },
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      plansState = [created, ...plansState];
      return new Response(JSON.stringify({ success: true, data: created }), {
        status: 201,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    if (url.includes('/contracts/plans') && method === 'GET') {
      return new Response(JSON.stringify({ success: true, data: plansState }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    if (url.includes('/contracts/ctr-1/pause') && method === 'POST') {
      contractsState = contractsState.map((c) => (c.id === 'ctr-1' ? { ...c, status: 'PAUSED' } : c));
      return new Response(JSON.stringify({ success: true, data: contractsState[0] }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    if (url.includes('/contracts/ctr-1/renew') && method === 'POST') {
      contractsState = contractsState.map((c) =>
        c.id === 'ctr-1' ? { ...c, status: 'ACTIVE', renewalCount: c.renewalCount + 1 } : c
      );
      return new Response(JSON.stringify({ success: true, data: contractsState[0] }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    if (url.includes('/customers')) {
      return new Response(
        JSON.stringify({
          success: true,
          data: {
            items: [
              {
                id: 'cust-1',
                customerNumber: 'CUST-PVT-001',
                name: 'Grand View Towers',
                type: 'COMMERCIAL',
                status: 'ACTIVE',
                phone: '+254-722-100200',
                addresses: [],
              },
            ],
            pagination: { page: 1, pageSize: 100, totalItems: 1, totalPages: 1 },
          },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    }

    if (url.includes('/contracts') && method === 'GET') {
      return new Response(JSON.stringify({ success: true, data: contractsState }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    return new Response(JSON.stringify({ success: true, data: [] }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  });
}

describe('ContractsPage & Service Plans UI', () => {
  beforeEach(() => {
    setStoredToken('mock.token');
    vi.stubGlobal('fetch', setupContractsMockFetch());
  });

  afterEach(() => {
    setStoredToken(null);
    vi.restoreAllMocks();
  });

  it('renders active contracts, MRR KPI, pauses and renews a contract', async () => {
    const user = userEvent.setup();
    renderApp('/contracts');

    expect(await screen.findByRole('heading', { name: /Contracts & Subscriptions/i })).toBeInTheDocument();
    expect(await screen.findByText('CTR-CF-2026-001')).toBeInTheDocument();
    expect(screen.getByText(/Grand View Towers — Commercial Recycling Annual Subscription/i)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /^Pause$/i }));
    expect(await screen.findByRole('button', { name: /^Resume$/i })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /^Renew$/i }));
    fireEvent.change(screen.getByLabelText(/Renewal Notes/i), {
      target: { value: 'Annual renewal executed' },
    });
    await user.click(screen.getByRole('button', { name: /Confirm Renewal/i }));

    expect(await screen.findByText(/Renewals: 1/i)).toBeInTheDocument();
  });

  it('switches to Service Plans tab and creates a new service plan', async () => {
    const user = userEvent.setup();
    renderApp('/contracts');

    expect(await screen.findByText('CTR-CF-2026-001')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Service Plans \(1\)/i }));
    expect(await screen.findByText('PLAN-CF-COM-PRO')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /New Service Plan/i }));
    fireEvent.change(screen.getByLabelText(/Plan Name \*/i), {
      target: { value: 'Industrial Daily Bulk' },
    });
    fireEvent.change(screen.getByLabelText(/Cycle Price \(USD\) \*/i), {
      target: { value: '850' },
    });
    await user.click(screen.getByRole('button', { name: /Create Plan/i }));

    expect(await screen.findByText('Industrial Daily Bulk')).toBeInTheDocument();
  });
});
