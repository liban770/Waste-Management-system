import { screen, fireEvent } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderApp } from '@/test/test-utils';
import { setStoredToken } from '@/services/apiClient';
import type { Invoice, Payment, BillingSummary } from '@/services/billing.service';

const mockInvoices: Invoice[] = [
  {
    id: 'inv-1',
    organizationId: 'org-cf',
    invoiceNumber: 'INV-CF-2026-002',
    customerId: 'cust-1',
    contractId: 'ctr-1',
    status: 'PARTIALLY_PAID',
    issueDate: '2026-12-01T00:00:00.000Z',
    dueDate: '2026-12-20T00:00:00.000Z',
    subtotalUsd: 486,
    taxRatePercent: 16,
    taxAmountUsd: 77.76,
    discountUsd: 0,
    totalAmountUsd: 563.76,
    amountPaidUsd: 250,
    balanceDueUsd: 313.76,
    currency: 'USD',
    notes: 'November 2026 subscription plus cardboard overage.',
    customer: {
      id: 'cust-1',
      customerNumber: 'CUST-PVT-001',
      name: 'Grand View Towers',
      type: 'COMMERCIAL',
      phone: '+254-722-100200',
    },
    contract: {
      id: 'ctr-1',
      contractNumber: 'CTR-CF-2026-001',
      title: 'Commercial Recycling Annual Subscription',
      billingCycle: 'MONTHLY',
    },
    _count: { items: 2, payments: 1 },
    createdAt: '2026-12-01T00:00:00.000Z',
    updatedAt: '2026-12-01T00:00:00.000Z',
  },
];

const mockPayments: Payment[] = [
  {
    id: 'pay-1',
    organizationId: 'org-cf',
    receiptNumber: 'RCP-CF-2026-002',
    invoiceId: 'inv-1',
    customerId: 'cust-1',
    amountUsd: 250,
    currency: 'USD',
    paymentMethod: 'MOBILE_MONEY',
    status: 'COMPLETED',
    referenceNumber: 'MPESA-QK8421XZ',
    paidAt: '2026-12-02T14:15:00.000Z',
    invoice: { id: 'inv-1', invoiceNumber: 'INV-CF-2026-002', totalAmountUsd: 563.76, status: 'PARTIALLY_PAID' },
    customer: { id: 'cust-1', customerNumber: 'CUST-PVT-001', name: 'Grand View Towers' },
    createdAt: '2026-12-02T14:15:00.000Z',
    updatedAt: '2026-12-02T14:15:00.000Z',
  },
];

const mockSummary: BillingSummary = {
  totalInvoices: 1,
  draftCount: 0,
  issuedCount: 0,
  partiallyPaidCount: 1,
  paidCount: 0,
  overdueCount: 0,
  voidCount: 0,
  totalBilledUsd: 563.76,
  totalCollectedUsd: 250,
  outstandingBalanceUsd: 313.76,
  overdueBalanceUsd: 0,
  collectionRatePercent: 44.3,
  paymentCount: 1,
  paymentsByMethod: { MOBILE_MONEY: 250 },
};

function setupBillingMockFetch() {
  let invoicesState = [...mockInvoices];
  let paymentsState = [...mockPayments];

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
            permissions: ['billing:view', 'billing:manage', 'customers:view', 'contracts:view'],
          },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    }

    if (url.includes('/billing/summary')) {
      return new Response(JSON.stringify({ success: true, data: mockSummary }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    if (url.includes('/billing/payments') && method === 'POST') {
      const body = JSON.parse(String(init?.body ?? '{}'));
      const newPay: Payment = {
        id: 'pay-2',
        organizationId: 'org-cf',
        receiptNumber: 'RCP-2026-8888',
        invoiceId: body.invoiceId,
        customerId: 'cust-1',
        amountUsd: body.amountUsd,
        currency: 'USD',
        paymentMethod: body.paymentMethod,
        status: 'COMPLETED',
        referenceNumber: body.referenceNumber,
        paidAt: new Date().toISOString(),
        invoice: { id: 'inv-1', invoiceNumber: 'INV-CF-2026-002', totalAmountUsd: 563.76, status: 'PAID' },
        customer: { id: 'cust-1', customerNumber: 'CUST-PVT-001', name: 'Grand View Towers' },
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      paymentsState = [newPay, ...paymentsState];
      invoicesState = invoicesState.map((inv) =>
        inv.id === body.invoiceId
          ? {
              ...inv,
              status: 'PAID',
              amountPaidUsd: inv.totalAmountUsd,
              balanceDueUsd: 0,
            }
          : inv
      );
      return new Response(JSON.stringify({ success: true, data: newPay }), {
        status: 201,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    if (url.includes('/billing/payments') && method === 'GET') {
      return new Response(JSON.stringify({ success: true, data: paymentsState }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    if (url.includes('/billing/invoices/generate-from-contract') && method === 'POST') {
      const created: Invoice = {
        id: 'inv-2',
        organizationId: 'org-cf',
        invoiceNumber: 'INV-2026-7777',
        customerId: 'cust-1',
        contractId: 'ctr-1',
        status: 'ISSUED',
        issueDate: '2026-12-03T00:00:00.000Z',
        dueDate: '2026-12-17T00:00:00.000Z',
        subtotalUsd: 450,
        taxRatePercent: 16,
        taxAmountUsd: 72,
        discountUsd: 0,
        totalAmountUsd: 522,
        amountPaidUsd: 0,
        balanceDueUsd: 522,
        currency: 'USD',
        customer: mockInvoices[0]!.customer,
        contract: mockInvoices[0]!.contract,
        _count: { items: 1, payments: 0 },
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      invoicesState = [created, ...invoicesState];
      return new Response(JSON.stringify({ success: true, data: created }), {
        status: 201,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    if (url.includes('/billing/invoices') && method === 'GET') {
      return new Response(JSON.stringify({ success: true, data: invoicesState }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    if (url.includes('/contracts') && method === 'GET') {
      return new Response(
        JSON.stringify({
          success: true,
          data: [
            {
              id: 'ctr-1',
              contractNumber: 'CTR-CF-2026-001',
              title: 'Commercial Recycling Annual Subscription',
              status: 'ACTIVE',
              billingCycle: 'MONTHLY',
              cyclePriceUsd: 450,
              customer: { name: 'Grand View Towers' },
            },
          ],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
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

    return new Response(JSON.stringify({ success: true, data: [] }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  });
}

describe('BillingPage & Payments UI', () => {
  beforeEach(() => {
    setStoredToken('mock.token');
    vi.stubGlobal('fetch', setupBillingMockFetch());
  });

  afterEach(() => {
    setStoredToken(null);
    vi.restoreAllMocks();
  });

  it('renders invoices and records final payment, transitioning invoice to PAID and logging receipt', async () => {
    const user = userEvent.setup();
    renderApp('/billing');

    expect(await screen.findByRole('heading', { name: /Billing & Payments/i })).toBeInTheDocument();
    expect(await screen.findByText('INV-CF-2026-002')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Record Payment/i }));
    fireEvent.change(screen.getByLabelText(/Transaction Reference/i), {
      target: { value: 'EFT-FINAL-009' },
    });
    await user.click(screen.getByRole('button', { name: /Confirm Payment/i }));

    // Switch to Payment Receipts tab and verify new receipt appears
    await user.click(await screen.findByRole('button', { name: /Payment Receipts \(2\)/i }));
    expect(await screen.findByText('RCP-2026-8888')).toBeInTheDocument();
    expect(screen.getByText(/EFT-FINAL-009/)).toBeInTheDocument();
  });

  it('generates a new invoice directly from an active contract', async () => {
    const user = userEvent.setup();
    renderApp('/billing');

    expect(await screen.findByText('INV-CF-2026-002')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Bill from Contract/i }));

    fireEvent.change(screen.getByLabelText(/Active Contract \*/i), {
      target: { value: 'ctr-1' },
    });
    await user.click(screen.getByRole('button', { name: /Generate Invoice/i }));

    expect(await screen.findByText('INV-2026-7777')).toBeInTheDocument();
  });
});
