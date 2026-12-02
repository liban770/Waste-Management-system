import { screen, fireEvent } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderApp } from '@/test/test-utils';
import { setStoredToken } from '@/services/apiClient';
import type { CollectionRequest, CollectionSummary } from '@/services/collection.service';

const initialCollections: CollectionRequest[] = [
  {
    id: 'col-1',
    organizationId: 'org-pvt',
    requestNumber: 'COL-PVT-001',
    requestType: 'CUSTOMER_REQUEST',
    status: 'PENDING',
    priority: 'HIGH',
    wasteCategoryId: 'cat-paper',
    locationSummary: 'Grand View Towers Loading Dock B1',
    estimatedQuantity: 900,
    estimatedUnit: 'KG',
    requestedDate: '2026-12-01T08:00:00.000Z',
    wasteCategory: {
      id: 'cat-paper',
      name: 'Paper and Cardboard',
      code: 'PAPER',
      colorHex: '#f59e0b',
      isHazardous: false,
      isRecyclable: true,
    },
    customer: {
      id: 'cust-1',
      customerNumber: 'CUST-PVT-001',
      name: 'Grand View Towers Commercial Center',
      type: 'COMMERCIAL',
      phone: '+254-722-100200',
    },
    history: [
      {
        id: 'h-1',
        collectionRequestId: 'col-1',
        fromStatus: null,
        toStatus: 'PENDING',
        reason: 'Customer requested cardboard collection',
        createdAt: '2026-12-01T08:00:00.000Z',
      },
    ],
    createdAt: '2026-12-01T08:00:00.000Z',
    updatedAt: '2026-12-01T08:00:00.000Z',
  },
  {
    id: 'col-2',
    organizationId: 'org-pvt',
    requestNumber: 'COL-PVT-002',
    requestType: 'CUSTOMER_REQUEST',
    status: 'IN_PROGRESS',
    priority: 'NORMAL',
    wasteCategoryId: 'cat-paper',
    locationSummary: 'Parklands Plaza Commercial Collection Point',
    estimatedQuantity: 500,
    estimatedUnit: 'KG',
    requestedDate: '2026-12-01T07:00:00.000Z',
    scheduledDate: '2026-12-01T09:00:00.000Z',
    scheduledTimeSlot: '09:00 - 11:00',
    assignedTeamName: 'Commercial Crew Alpha',
    assignedDriverName: 'Daniel Ochieng',
    assignedVehiclePlate: 'KDD 412T',
    wasteCategory: {
      id: 'cat-paper',
      name: 'Paper and Cardboard',
      code: 'PAPER',
      colorHex: '#f59e0b',
      isHazardous: false,
      isRecyclable: true,
    },
    createdAt: '2026-12-01T07:00:00.000Z',
    updatedAt: '2026-12-01T09:15:00.000Z',
  },
];

const mockSummary: CollectionSummary = {
  totalRequests: 2,
  activeRequests: 2,
  byStatus: {
    PENDING: 1,
    APPROVED: 0,
    SCHEDULED: 0,
    ASSIGNED: 0,
    IN_PROGRESS: 1,
    COMPLETED: 0,
    CANCELLED: 0,
    FAILED: 0,
  },
  totalCollectedKg: 0,
  totalCollectedTonnes: 0,
  completionRatePercent: 100,
};

function setupCollectionsMockFetch() {
  let items = [...initialCollections];

  return vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    const method = init?.method ?? 'GET';

    if (url.endsWith('/auth/me')) {
      return new Response(
        JSON.stringify({
          success: true,
          data: {
            id: 'u-admin',
            email: 'company.admin@cleanfuture.com',
            firstName: 'Marcus',
            lastName: 'Vance',
            isSuperAdmin: false,
            permissions: [
              'collections:view',
              'collections:create',
              'collections:update',
              'collections:approve',
              'waste:view',
              'customers:view',
            ],
          },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    }

    if (url.includes('/waste/categories')) {
      return new Response(
        JSON.stringify({
          success: true,
          data: [
            {
              id: 'cat-paper',
              name: 'Paper and Cardboard',
              code: 'PAPER',
              colorHex: '#f59e0b',
              isHazardous: false,
              isRecyclable: true,
              isSystem: true,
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
          data: { items: [], pagination: { page: 1, pageSize: 20, totalItems: 0, totalPages: 1 } },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    }

    if (url.includes('/collections/summary')) {
      return new Response(JSON.stringify({ success: true, data: mockSummary }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    if (url.match(/\/collections\/[^/]+\/approve/) && method === 'POST') {
      items = items.map((i) => (i.id === 'col-1' ? { ...i, status: 'APPROVED' } : i));
      return new Response(JSON.stringify({ success: true, data: items[0] }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    if (url.match(/\/collections\/[^/]+\/complete/) && method === 'POST') {
      const body = JSON.parse(String(init?.body ?? '{}'));
      items = items.map((i) =>
        i.id === 'col-2'
          ? {
              ...i,
              status: 'COMPLETED',
              actualQuantity: body.actualQuantity,
              actualUnit: body.actualUnit,
              actualQuantityKg: body.actualQuantity,
              wasteRecord: {
                id: 'wr-auto',
                recordNumber: 'WR-COL-PVT-002',
                quantityKg: body.actualQuantity,
                disposalMethod: body.disposalMethod ?? 'PENDING',
              },
            }
          : i
      );
      return new Response(JSON.stringify({ success: true, data: items[1] }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    if (url.match(/\/collections\/col-1$/) && method === 'GET') {
      return new Response(JSON.stringify({ success: true, data: items[0] }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    if (url.includes('/collections') && method === 'POST') {
      const body = JSON.parse(String(init?.body ?? '{}'));
      const newCol: CollectionRequest = {
        id: 'col-new',
        organizationId: 'org-pvt',
        requestNumber: 'COL-NEW-900',
        requestType: body.requestType ?? 'CUSTOMER_REQUEST',
        status: 'PENDING',
        priority: body.priority ?? 'NORMAL',
        wasteCategoryId: body.wasteCategoryId,
        locationSummary: body.locationSummary,
        estimatedQuantity: body.estimatedQuantity ?? null,
        estimatedUnit: body.estimatedUnit ?? 'KG',
        requestedDate: new Date().toISOString(),
        wasteCategory: initialCollections[0].wasteCategory,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      items = [newCol, ...items];
      return new Response(JSON.stringify({ success: true, data: newCol }), {
        status: 201,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    if (url.includes('/collections') && method === 'GET') {
      return new Response(
        JSON.stringify({
          success: true,
          data: { items, pagination: { page: 1, pageSize: 100, totalItems: items.length, totalPages: 1 } },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    }

    return new Response(JSON.stringify({ success: true, data: {} }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  });
}

describe('CollectionsPage & Collection Workflow UI', () => {
  beforeEach(() => {
    setStoredToken('mock.token');
    vi.stubGlobal('fetch', setupCollectionsMockFetch());
  });

  afterEach(() => {
    setStoredToken(null);
    vi.restoreAllMocks();
  });

  it('renders collection management console and active requests', async () => {
    renderApp('/collections');

    expect(await screen.findByRole('heading', { name: /Collection Management/i })).toBeInTheDocument();
    expect(await screen.findByText('COL-PVT-001')).toBeInTheDocument();
    expect(screen.getByText('COL-PVT-002')).toBeInTheDocument();
    expect(screen.getByText(/Grand View Towers Loading Dock B1/i)).toBeInTheDocument();
    expect(screen.getByText(/Commercial Crew Alpha/i)).toBeInTheDocument();
  });

  it('filters collection requests by status pill', async () => {
    const user = userEvent.setup();
    renderApp('/collections');

    expect(await screen.findByText('COL-PVT-001')).toBeInTheDocument();
    expect(screen.getByText('COL-PVT-002')).toBeInTheDocument();

    const inProgressBtn = screen.getByRole('button', { name: 'In Progress' });
    await user.click(inProgressBtn);

    expect(screen.getByText('COL-PVT-002')).toBeInTheDocument();
    expect(screen.queryByText('COL-PVT-001')).not.toBeInTheDocument();
  });

  it('creates a new collection request via modal', async () => {
    const user = userEvent.setup();
    renderApp('/collections');

    expect(await screen.findByText('COL-PVT-001')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /New Collection Request/i }));
    expect(await screen.findByText('Create Collection Request')).toBeInTheDocument();

    const locInput = screen.getByLabelText(/Collection Location \*/i);
    fireEvent.change(locInput, { target: { value: 'Westgate Mall Basement Compactor' } });

    await user.click(screen.getByRole('button', { name: /Submit Request/i }));
    expect(await screen.findByText('Westgate Mall Basement Compactor')).toBeInTheDocument();
  });

  it('approves a pending request and opens status history timeline', async () => {
    const user = userEvent.setup();
    renderApp('/collections');

    expect(await screen.findByText('COL-PVT-001')).toBeInTheDocument();

    const approveBtn = screen.getByRole('button', { name: /^Approve$/i });
    await user.click(approveBtn);

    // Once approved, Schedule action button appears
    expect(await screen.findByRole('button', { name: /^Schedule$/i })).toBeInTheDocument();

    // Open history modal for COL-PVT-001
    const historyButtons = screen.getAllByRole('button', { name: /History/i });
    await user.click(historyButtons[0]);

    expect(await screen.findByText(/Collection Timeline: COL-PVT-001/i)).toBeInTheDocument();
    expect(screen.getByText(/Customer requested cardboard collection/i)).toBeInTheDocument();
  });

  it('completes an in-progress collection with recorded mass and shows auto waste record badge', async () => {
    const user = userEvent.setup();
    renderApp('/collections');

    expect(await screen.findByText('COL-PVT-002')).toBeInTheDocument();

    const completeBtn = screen.getByRole('button', { name: /^Complete$/i });
    await user.click(completeBtn);

    expect(await screen.findByText(/Complete Collection \(COL-PVT-002\)/i)).toBeInTheDocument();

    const massInput = screen.getByLabelText(/Collected Mass \*/i);
    fireEvent.change(massInput, { target: { value: '620' } });

    await user.click(screen.getByRole('button', { name: /Complete Collection/i }));
    expect(await screen.findByText(/Waste Log: WR-COL-PVT-002/i)).toBeInTheDocument();
  });
});
