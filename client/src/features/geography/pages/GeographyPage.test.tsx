import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderApp } from '@/test/test-utils';
import { setStoredToken } from '@/services/apiClient';
import type { City, ServiceArea, CollectionLocation } from '@/services/geography.service';

const mockCities: City[] = [
  {
    id: 'c-nbi',
    name: 'Metro City / Nairobi',
    code: 'NBI',
    state: 'Nairobi County',
    country: 'Kenya',
    districts: [
      {
        id: 'd-cen',
        cityId: 'c-nbi',
        name: 'Central District',
        code: 'CEN',
        neighborhoods: [
          {
            id: 'nh-cbd',
            districtId: 'd-cen',
            name: 'Commercial Central Business District',
            code: 'CBD',
            postalCode: '00100',
            createdAt: '2026-11-28T00:00:00.000Z',
            updatedAt: '2026-11-28T00:00:00.000Z',
          },
        ],
        createdAt: '2026-11-28T00:00:00.000Z',
        updatedAt: '2026-11-28T00:00:00.000Z',
      },
    ],
    createdAt: '2026-11-28T00:00:00.000Z',
    updatedAt: '2026-11-28T00:00:00.000Z',
  },
];

const mockServiceAreas: ServiceArea[] = [
  {
    id: 'sa-1',
    name: 'Central CBD Sanitation Zone A',
    code: 'SA-MUN-CBD01',
    status: 'ACTIVE',
    organizationId: 'org-mun',
    neighborhood: {
      id: 'nh-cbd',
      districtId: 'd-cen',
      name: 'Commercial Central Business District',
      code: 'CBD',
      district: {
        id: 'd-cen',
        cityId: 'c-nbi',
        name: 'Central District',
        code: 'CEN',
        createdAt: '2026-11-28T00:00:00.000Z',
        updatedAt: '2026-11-28T00:00:00.000Z',
      },
      createdAt: '2026-11-28T00:00:00.000Z',
      updatedAt: '2026-11-28T00:00:00.000Z',
    },
    _count: { collectionLocations: 5 },
    createdAt: '2026-11-28T00:00:00.000Z',
    updatedAt: '2026-11-28T00:00:00.000Z',
  },
];

const mockLocations: CollectionLocation[] = [
  {
    id: 'loc-1',
    name: 'Kenyatta Avenue Public Waste Station',
    code: 'LOC-CBD-001',
    address: 'Kenyatta Ave & Kimathi St Junction',
    latitude: -1.28333,
    longitude: 36.81667,
    locationType: 'PUBLIC_DUMPSTER',
    status: 'ACTIVE',
    serviceAreaId: 'sa-1',
    serviceArea: {
      id: 'sa-1',
      name: 'Central CBD Sanitation Zone A',
      code: 'SA-MUN-CBD01',
    },
    organizationId: 'org-mun',
    createdAt: '2026-11-28T00:00:00.000Z',
    updatedAt: '2026-11-28T00:00:00.000Z',
  },
];

function setupGeographyMockFetch() {
  return vi.fn(async (input: RequestInfo | URL) => {
    const url = String(input);

    if (url.endsWith('/auth/me')) {
      return new Response(
        JSON.stringify({
          success: true,
          data: {
            id: 'u-mun',
            email: 'municipal.admin@metrocity.gov',
            firstName: 'Municipal',
            lastName: 'Admin',
            isSuperAdmin: false,
            permissions: ['geography:view', 'geography:manage'],
          },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      );
    }

    if (url.includes('/geography/cities')) {
      return new Response(JSON.stringify({ success: true, data: mockCities }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    if (url.includes('/geography/service-areas')) {
      return new Response(JSON.stringify({ success: true, data: mockServiceAreas }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    if (url.includes('/geography/locations')) {
      return new Response(JSON.stringify({ success: true, data: mockLocations }), {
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

describe('GeographyPage & Location Management UI', () => {
  beforeEach(() => {
    setStoredToken('mock.token');
    vi.stubGlobal('fetch', setupGeographyMockFetch());
  });

  afterEach(() => {
    setStoredToken(null);
    vi.restoreAllMocks();
  });

  it('renders service areas tab with zone details', async () => {
    renderApp('/geography');

    expect(await screen.findByRole('heading', { name: /Geographic & Location Management/i })).toBeInTheDocument();
    expect(await screen.findByText('Central CBD Sanitation Zone A')).toBeInTheDocument();
    expect(screen.getByText('SA-MUN-CBD01')).toBeInTheDocument();
    expect(screen.getByText(/Commercial Central Business District/i)).toBeInTheDocument();
  });

  it('switches to collection points tab and displays GPS coordinates', async () => {
    const user = userEvent.setup();
    renderApp('/geography');

    const locTabButton = await screen.findByRole('button', { name: /Collection Points/i });
    await user.click(locTabButton);

    expect(await screen.findByText('Kenyatta Avenue Public Waste Station')).toBeInTheDocument();
    expect(screen.getByText('LOC-CBD-001')).toBeInTheDocument();
    expect(screen.getByText('Kenyatta Ave & Kimathi St Junction')).toBeInTheDocument();
    expect(screen.getByText(/-1.28333, 36.81667/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /view map/i })).toHaveAttribute(
      'href',
      'https://www.google.com/maps?q=-1.28333,36.81667',
    );
  });

  it('switches to hierarchy explorer tab and displays city districts', async () => {
    const user = userEvent.setup();
    renderApp('/geography');

    const hierTabButton = await screen.findByRole('button', { name: /Hierarchy Explorer/i });
    await user.click(hierTabButton);

    expect(await screen.findByText('Metro City / Nairobi')).toBeInTheDocument();
    expect(screen.getByText('Central District')).toBeInTheDocument();
    expect(screen.getByText('Commercial Central Business District')).toBeInTheDocument();
  });

  it('opens create service area dialog on action button click', async () => {
    const user = userEvent.setup();
    renderApp('/geography');

    const addAreaBtn = await screen.findByRole('button', { name: /Add Service Area/i });
    await user.click(addAreaBtn);

    expect(await screen.findByRole('heading', { name: /Create Service Area/i })).toBeInTheDocument();
    expect(screen.getByLabelText(/Service Area Name/i)).toBeInTheDocument();
  });
});
