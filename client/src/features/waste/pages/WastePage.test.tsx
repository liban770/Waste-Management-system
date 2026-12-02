import { screen, fireEvent } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderApp } from '@/test/test-utils';
import { setStoredToken } from '@/services/apiClient';
import type { WasteCategory, WasteType, WasteRecord, WasteReportSummary } from '@/services/waste.service';

const mockCategories: WasteCategory[] = [
  {
    id: 'cat-organic',
    name: 'Organic Waste',
    code: 'ORGANIC',
    description: 'Biodegradable market and food waste',
    colorHex: '#10b981',
    isHazardous: false,
    isRecyclable: true,
    isSystem: true,
    wasteTypes: [
      {
        id: 'wt-food',
        categoryId: 'cat-organic',
        name: 'Food & Market Produce Scraps',
        code: 'ORG-FOOD',
        hazardLevel: 'NON_HAZARDOUS',
        handlingInstructions: 'Collect in sealed leak-proof bins',
        defaultUnit: 'KG',
        isSystem: true,
        createdAt: '2026-12-01T00:00:00.000Z',
        updatedAt: '2026-12-01T00:00:00.000Z',
      },
    ],
    createdAt: '2026-12-01T00:00:00.000Z',
    updatedAt: '2026-12-01T00:00:00.000Z',
  },
  {
    id: 'cat-haz',
    name: 'Hazardous Waste',
    code: 'HAZARDOUS',
    description: 'Regulated toxic and medical waste',
    colorHex: '#ef4444',
    isHazardous: true,
    isRecyclable: false,
    isSystem: true,
    wasteTypes: [
      {
        id: 'wt-med',
        categoryId: 'cat-haz',
        name: 'Clinical & Biomedical Waste',
        code: 'HAZ-MED',
        hazardLevel: 'CRITICAL',
        handlingInstructions: 'Strict PPE required',
        defaultUnit: 'KG',
        isSystem: true,
        createdAt: '2026-12-01T00:00:00.000Z',
        updatedAt: '2026-12-01T00:00:00.000Z',
      },
    ],
    createdAt: '2026-12-01T00:00:00.000Z',
    updatedAt: '2026-12-01T00:00:00.000Z',
  },
];

const mockTypes: WasteType[] = mockCategories.flatMap((c) => c.wasteTypes ?? []);

const initialMockRecords: WasteRecord[] = [
  {
    id: 'rec-1',
    organizationId: 'org-mun',
    wasteCategoryId: 'cat-organic',
    wasteTypeId: 'wt-food',
    recordNumber: 'WR-MUN-001',
    quantity: 2.4,
    unit: 'TONNE',
    quantityKg: 2400,
    collectionDate: '2026-11-28T09:30:00.000Z',
    locationName: 'City Market Station',
    disposalMethod: 'COMPOSTING',
    disposalFacility: 'Metro Municipal Composting Plant',
    disposedAt: '2026-11-28T13:15:00.000Z',
    wasteCategory: {
      id: 'cat-organic',
      name: 'Organic Waste',
      code: 'ORGANIC',
      colorHex: '#10b981',
      isHazardous: false,
      isRecyclable: true,
    },
    wasteType: {
      id: 'wt-food',
      name: 'Food & Market Produce Scraps',
      code: 'ORG-FOOD',
      hazardLevel: 'NON_HAZARDOUS',
    },
    createdAt: '2026-11-28T09:30:00.000Z',
    updatedAt: '2026-11-28T13:15:00.000Z',
  },
  {
    id: 'rec-2',
    organizationId: 'org-mun',
    wasteCategoryId: 'cat-haz',
    wasteTypeId: 'wt-med',
    recordNumber: 'WR-MUN-002',
    quantity: 120,
    unit: 'KG',
    quantityKg: 120,
    collectionDate: '2026-11-29T10:00:00.000Z',
    locationName: 'Central Clinic Annex',
    disposalMethod: 'PENDING',
    wasteCategory: {
      id: 'cat-haz',
      name: 'Hazardous Waste',
      code: 'HAZARDOUS',
      colorHex: '#ef4444',
      isHazardous: true,
      isRecyclable: false,
    },
    wasteType: {
      id: 'wt-med',
      name: 'Clinical & Biomedical Waste',
      code: 'HAZ-MED',
      hazardLevel: 'CRITICAL',
    },
    createdAt: '2026-11-29T10:00:00.000Z',
    updatedAt: '2026-11-29T10:00:00.000Z',
  },
];

const mockReport: WasteReportSummary = {
  totals: {
    totalRecords: 2,
    totalQuantityKg: 2520,
    totalQuantityTonnes: 2.52,
    recyclableKg: 2400,
    divertedKg: 2400,
    diversionRatePercent: 95.2,
    hazardousKg: 120,
    hazardousCount: 1,
    pendingDisposalCount: 1,
    disposedCount: 1,
  },
  byCategory: [
    {
      categoryId: 'cat-organic',
      categoryName: 'Organic Waste',
      categoryCode: 'ORGANIC',
      colorHex: '#10b981',
      isHazardous: false,
      isRecyclable: true,
      recordCount: 1,
      totalKg: 2400,
      totalTonnes: 2.4,
      percentage: 95.2,
    },
  ],
  byDisposalMethod: [
    {
      method: 'COMPOSTING',
      recordCount: 1,
      totalKg: 2400,
      totalTonnes: 2.4,
      percentage: 95.2,
    },
  ],
  byLocation: [
    {
      locationName: 'City Market Station',
      serviceAreaName: 'Central CBD Zone A',
      recordCount: 1,
      totalKg: 2400,
      totalTonnes: 2.4,
    },
  ],
};

function setupWasteMockFetch() {
  let recordsState = [...initialMockRecords];

  return vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    const method = init?.method ?? 'GET';

    if (url.endsWith('/auth/me')) {
      return new Response(
        JSON.stringify({
          success: true,
          data: {
            id: 'u-mun',
            email: 'municipal.admin@metrocity.gov',
            firstName: 'Sarah',
            lastName: 'Jenkins',
            isSuperAdmin: false,
            permissions: ['waste:view', 'waste:manage', 'geography:view'],
          },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    }

    if (url.includes('/waste/categories')) {
      return new Response(JSON.stringify({ success: true, data: mockCategories }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    if (url.includes('/waste/types')) {
      return new Response(JSON.stringify({ success: true, data: mockTypes }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    if (url.includes('/waste/reports/summary')) {
      return new Response(JSON.stringify({ success: true, data: mockReport }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    if (url.includes('/geography/locations')) {
      return new Response(JSON.stringify({ success: true, data: [] }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    if (url.includes('/waste/records') && method === 'GET') {
      return new Response(
        JSON.stringify({
          success: true,
          data: {
            items: recordsState,
            pagination: { page: 1, pageSize: 100, totalItems: recordsState.length, totalPages: 1 },
          },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    }

    if (url.includes('/waste/records') && method === 'POST') {
      const body = JSON.parse(String(init?.body ?? '{}'));
      const quantityKg = body.unit === 'TONNE' ? body.quantity * 1000 : body.quantity;
      const newRec: WasteRecord = {
        id: 'rec-new',
        organizationId: 'org-mun',
        wasteCategoryId: body.wasteCategoryId,
        recordNumber: body.recordNumber ?? 'WR-NEW-001',
        quantity: body.quantity,
        unit: body.unit,
        quantityKg,
        collectionDate: body.collectionDate,
        locationName: body.locationName ?? 'New Station',
        disposalMethod: body.disposalMethod ?? 'PENDING',
        wasteCategory: mockCategories[0],
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      recordsState = [newRec, ...recordsState];
      return new Response(JSON.stringify({ success: true, data: newRec }), {
        status: 201,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    if (url.includes('/waste/records/') && method === 'PATCH') {
      const body = JSON.parse(String(init?.body ?? '{}'));
      recordsState = recordsState.map((r) =>
        r.id === 'rec-2'
          ? {
              ...r,
              disposalMethod: body.disposalMethod ?? r.disposalMethod,
              disposalFacility: body.disposalFacility ?? r.disposalFacility,
            }
          : r
      );
      return new Response(JSON.stringify({ success: true, data: recordsState[1] }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    return new Response(JSON.stringify({ success: true, data: {} }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  });
}

describe('WastePage & Waste Management UI', () => {
  beforeEach(() => {
    setStoredToken('mock.token');
    vi.stubGlobal('fetch', setupWasteMockFetch());
  });

  afterEach(() => {
    setStoredToken(null);
    vi.restoreAllMocks();
  });

  it('renders waste dashboard metrics and recorded quantities', async () => {
    renderApp('/waste');

    expect(await screen.findByRole('heading', { name: /Waste Management/i })).toBeInTheDocument();
    expect(await screen.findByText('WR-MUN-001')).toBeInTheDocument();
    expect(screen.getByText('WR-MUN-002')).toBeInTheDocument();
    expect(screen.getByText('2.52 t')).toBeInTheDocument();
    expect(screen.getByText('95.2%')).toBeInTheDocument();
    expect(screen.getByText(/Metro Municipal Composting Plant/i)).toBeInTheDocument();
  });

  it('switches to Categories & Types tab and displays classification metadata', async () => {
    const user = userEvent.setup();
    renderApp('/waste');

    expect(await screen.findByText('WR-MUN-001')).toBeInTheDocument();

    const categoriesTab = screen.getByRole('button', { name: /Categories & Types/i });
    await user.click(categoriesTab);

    expect(await screen.findByText('ORGANIC')).toBeInTheDocument();
    expect(screen.getByText('HAZARDOUS')).toBeInTheDocument();
    expect(screen.getByText('Food & Market Produce Scraps')).toBeInTheDocument();
    expect(screen.getByText('Clinical & Biomedical Waste')).toBeInTheDocument();
  });

  it('switches to Waste Reports tab and displays volume and location breakdowns', async () => {
    const user = userEvent.setup();
    renderApp('/waste');

    expect(await screen.findByText('WR-MUN-001')).toBeInTheDocument();

    const reportsTab = screen.getByRole('button', { name: /Waste Reports/i });
    await user.click(reportsTab);

    expect(await screen.findByText('Waste Volume by Category')).toBeInTheDocument();
    expect(screen.getByText('Disposal & Recovery Breakdown')).toBeInTheDocument();
    expect(screen.getByText('Waste Tracked by Location')).toBeInTheDocument();
    expect(screen.getByText('City Market Station')).toBeInTheDocument();
  });

  it('opens Record Waste modal, converts tonnes to kg preview, and saves a new record', async () => {
    const user = userEvent.setup();
    renderApp('/waste');

    expect(await screen.findByText('WR-MUN-001')).toBeInTheDocument();

    const recordBtn = screen.getByRole('button', { name: /Record Waste/i });
    await user.click(recordBtn);

    expect(await screen.findByText('Record Collected Waste Quantity')).toBeInTheDocument();

    const numInput = screen.getByLabelText(/Record Number/i);
    fireEvent.change(numInput, { target: { value: 'WR-TEST-777' } });

    const qtyInput = screen.getByLabelText(/Quantity \*/i);
    fireEvent.change(qtyInput, { target: { value: '3.5' } });

    const unitSelect = screen.getByLabelText(/Measurement Unit \*/i);
    fireEvent.change(unitSelect, { target: { value: 'TONNE' } });

    expect(await screen.findByText(/= 3,500 kg/i)).toBeInTheDocument();

    const locInput = screen.getByLabelText(/Location Description/i);
    fireEvent.change(locInput, { target: { value: 'Northside Transfer Bay' } });

    const submitBtn = screen.getByRole('button', { name: /Save Waste Record/i });
    await user.click(submitBtn);

    expect(await screen.findByText('WR-TEST-777')).toBeInTheDocument();
  });

  it('opens disposal tracking modal on pending record and updates disposal facility', async () => {
    const user = userEvent.setup();
    renderApp('/waste');

    expect(await screen.findByText('WR-MUN-002')).toBeInTheDocument();

    const logDisposalBtn = screen.getByRole('button', { name: /Log Disposal/i });
    await user.click(logDisposalBtn);

    expect(await screen.findByText(/Disposal Tracking \(WR-MUN-002\)/i)).toBeInTheDocument();

    const facilityInput = screen.getByLabelText(/Disposal \/ Recovery Facility/i);
    fireEvent.change(facilityInput, { target: { value: 'Licensed Bio-Incinerator A' } });

    const saveBtn = screen.getByRole('button', { name: /Save Disposal Info/i });
    await user.click(saveBtn);

    expect(await screen.findByText(/Licensed Bio-Incinerator A/i)).toBeInTheDocument();
  });
});
