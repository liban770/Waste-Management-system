import { screen, fireEvent } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderApp } from '@/test/test-utils';
import { setStoredToken } from '@/services/apiClient';
import type { CollectionRoute } from '@/services/schedule-route.service';

const mockRoutes: CollectionRoute[] = [
  {
    id: 'rt-1',
    organizationId: 'org-pvt',
    code: 'RT-PVT-WST01',
    name: 'Westlands & Parklands Commercial Recycling Route',
    startLocation: 'CleanFuture Industrial Yard',
    endLocation: 'East Africa Recovery Center',
    assignedTeamName: 'Commercial Crew Alpha',
    assignedDriverName: 'Daniel Ochieng',
    assignedVehiclePlate: 'KDD 412T',
    estimatedDistanceKm: 24,
    estimatedDurationMin: 180,
    status: 'ACTIVE',
    stops: [
      {
        id: 'stop-1',
        routeId: 'rt-1',
        stopOrder: 1,
        name: 'Grand View Towers Loading Dock B1',
        address: 'Parklands Road',
        estimatedArrivalMin: 30,
      },
    ],
    runs: [
      {
        id: 'run-1',
        organizationId: 'org-pvt',
        routeId: 'rt-1',
        runDate: '2026-12-01T08:30:00.000Z',
        status: 'COMPLETED',
        stopsCompleted: 1,
        totalStops: 1,
        actualDistanceKm: 23.4,
        actualDurationMin: 165,
        vehiclePlate: 'KDD 412T',
      },
    ],
    createdAt: '2026-12-01T00:00:00.000Z',
    updatedAt: '2026-12-01T00:00:00.000Z',
  },
];

function setupRoutesMockFetch() {
  let routesState = [...mockRoutes];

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
            permissions: ['routes:view', 'routes:manage', 'geography:view'],
          },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    }

    if (url.includes('/routes') && method === 'POST' && url.endsWith('/stops')) {
      const body = JSON.parse(String(init?.body ?? '{}'));
      const newStop = {
        id: 'stop-2',
        routeId: 'rt-1',
        stopOrder: 2,
        name: body.name,
        address: body.address,
      };
      routesState = routesState.map((r) =>
        r.id === 'rt-1' ? { ...r, stops: [...r.stops, newStop] } : r
      );
      return new Response(JSON.stringify({ success: true, data: newStop }), {
        status: 201,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    if (url.includes('/routes') && method === 'GET') {
      return new Response(JSON.stringify({ success: true, data: routesState }), {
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

describe('RoutesPage UI', () => {
  beforeEach(() => {
    setStoredToken('mock.token');
    vi.stubGlobal('fetch', setupRoutesMockFetch());
  });

  afterEach(() => {
    setStoredToken(null);
    vi.restoreAllMocks();
  });

  it('renders routes dashboard with route metadata and run history modal', async () => {
    const user = userEvent.setup();
    renderApp('/routes');

    expect(await screen.findByRole('heading', { name: /Route Management/i })).toBeInTheDocument();
    expect(await screen.findByText('RT-PVT-WST01')).toBeInTheDocument();
    expect(screen.getByText(/Westlands & Parklands Commercial Recycling Route/i)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Runs \(1\)/i }));
    expect(await screen.findByText('Route Execution History')).toBeInTheDocument();
    expect(screen.getByText(/23.4 km/i)).toBeInTheDocument();
  });

  it('opens stops modal and adds a new ordered collection stop', async () => {
    const user = userEvent.setup();
    renderApp('/routes');

    expect(await screen.findByText('RT-PVT-WST01')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Stops \(1\)/i }));

    expect(await screen.findByText(/Route Stops: Westlands & Parklands/i)).toBeInTheDocument();
    expect(screen.getByText('Grand View Towers Loading Dock B1')).toBeInTheDocument();

    fireEvent.change(screen.getByPlaceholderText(/Stop name \*/i), {
      target: { value: 'Sarit Centre Loading Bay' },
    });
    fireEvent.change(screen.getByPlaceholderText(/Street address \*/i), {
      target: { value: 'Karuna Road, Westlands' },
    });

    await user.click(screen.getByRole('button', { name: /Add Stop/i }));
    expect(await screen.findByText('Sarit Centre Loading Bay')).toBeInTheDocument();
  });
});
