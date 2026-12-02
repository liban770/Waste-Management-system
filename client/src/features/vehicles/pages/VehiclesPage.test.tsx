import { screen, fireEvent } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderApp } from '@/test/test-utils';
import { setStoredToken } from '@/services/apiClient';
import type { Vehicle, FleetSummary } from '@/services/vehicle.service';

const mockVehicles: Vehicle[] = [
  {
    id: 'veh-1',
    organizationId: 'org-pvt',
    registrationNumber: 'KDD 412T',
    fleetCode: 'CF-COMP-01',
    vehicleType: 'COMPACTOR_TRUCK',
    make: 'Mercedes-Benz',
    model: 'Atego 1624',
    year: 2024,
    capacityTonnes: 12.5,
    fuelType: 'DIESEL',
    odometerKm: 28900,
    status: 'AVAILABLE',
    maintenanceRecords: [],
    fuelRecords: [
      {
        id: 'fuel-1',
        vehicleId: 'veh-1',
        fuelDate: '2026-12-01T08:00:00.000Z',
        liters: 120,
        costPerLiter: 1.4,
        totalCost: 168,
        odometerKm: 28900,
        fuelStation: 'Shell Westlands',
        receiptNumber: 'FUEL-CF-4410',
      },
    ],
    createdAt: '2026-12-01T00:00:00.000Z',
    updatedAt: '2026-12-01T00:00:00.000Z',
  },
  {
    id: 'veh-2',
    organizationId: 'org-pvt',
    registrationNumber: 'KDJ 889Q',
    fleetCode: 'CF-SKIP-02',
    vehicleType: 'SKIP_LOADER',
    make: 'Isuzu',
    model: 'FRR 600',
    year: 2023,
    capacityTonnes: 8.5,
    fuelType: 'DIESEL',
    odometerKm: 19450,
    status: 'UNDER_MAINTENANCE',
    maintenanceRecords: [
      {
        id: 'm-1',
        vehicleId: 'veh-2',
        maintenanceType: 'HYDRAULIC_REPAIR',
        status: 'IN_PROGRESS',
        description: 'Hydraulic hoist cylinder seal replacement',
        serviceProvider: 'Central Workshop',
        costUsd: 640,
        scheduledDate: '2026-12-01T08:00:00.000Z',
      },
    ],
    fuelRecords: [],
    createdAt: '2026-12-01T00:00:00.000Z',
    updatedAt: '2026-12-01T00:00:00.000Z',
  },
];

const mockSummary: FleetSummary = {
  totalVehicles: 2,
  operationalCount: 1,
  availabilityRatePercent: 50,
  totalCapacityTonnes: 21,
  byStatus: {
    AVAILABLE: 1,
    ASSIGNED: 0,
    IN_SERVICE: 0,
    UNDER_MAINTENANCE: 1,
    OUT_OF_SERVICE: 0,
  },
  totalMaintenanceCostUsd: 640,
  totalFuelLiters: 120,
  totalFuelCostUsd: 168,
};

function setupVehicleMockFetch() {
  let vehiclesState = [...mockVehicles];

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
            permissions: ['vehicles:view', 'vehicles:manage'],
          },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    }

    if (url.includes('/vehicles/summary')) {
      return new Response(JSON.stringify({ success: true, data: mockSummary }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    if (url.includes('/vehicles') && method === 'POST' && url.endsWith('/fuel')) {
      const body = JSON.parse(String(init?.body ?? '{}'));
      const newFuel = {
        id: 'fuel-2',
        vehicleId: 'veh-1',
        fuelDate: new Date().toISOString(),
        liters: body.liters,
        costPerLiter: body.costPerLiter,
        totalCost: Number((body.liters * body.costPerLiter).toFixed(2)),
        fuelStation: body.fuelStation,
      };
      vehiclesState = vehiclesState.map((v) =>
        v.id === 'veh-1' ? { ...v, fuelRecords: [newFuel, ...v.fuelRecords] } : v
      );
      return new Response(JSON.stringify({ success: true, data: newFuel }), {
        status: 201,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    if (url.includes('/vehicles') && method === 'POST') {
      const body = JSON.parse(String(init?.body ?? '{}'));
      const created: Vehicle = {
        id: 'veh-3',
        organizationId: 'org-pvt',
        registrationNumber: body.registrationNumber,
        vehicleType: body.vehicleType,
        make: body.make,
        model: body.model,
        capacityTonnes: body.capacityTonnes,
        fuelType: body.fuelType,
        odometerKm: body.odometerKm ?? 0,
        status: 'AVAILABLE',
        maintenanceRecords: [],
        fuelRecords: [],
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      vehiclesState = [created, ...vehiclesState];
      return new Response(JSON.stringify({ success: true, data: created }), {
        status: 201,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    if (url.includes('/vehicles') && method === 'GET') {
      return new Response(JSON.stringify({ success: true, data: vehiclesState }), {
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

describe('VehiclesPage & Fleet Management UI', () => {
  beforeEach(() => {
    setStoredToken('mock.token');
    vi.stubGlobal('fetch', setupVehicleMockFetch());
  });

  afterEach(() => {
    setStoredToken(null);
    vi.restoreAllMocks();
  });

  it('renders fleet KPI metrics, vehicles, and disables driver assignment for vehicles under maintenance', async () => {
    renderApp('/vehicles');

    expect(await screen.findByRole('heading', { name: /Vehicle & Fleet Management/i })).toBeInTheDocument();
    expect(await screen.findByText('KDD 412T')).toBeInTheDocument();
    expect(screen.getByText('KDJ 889Q')).toBeInTheDocument();
    expect(screen.getByText('50%')).toBeInTheDocument();
    expect(screen.getByText('Blocked from new assignments')).toBeInTheDocument();

    const assignBtns = screen.getAllByRole('button', { name: /Assign Driver/i });
    expect(assignBtns[0]).not.toBeDisabled();
    expect(assignBtns[1]).toBeDisabled();
  });

  it('opens maintenance log modal and displays active repair details', async () => {
    const user = userEvent.setup();
    renderApp('/vehicles');

    expect(await screen.findByText('KDJ 889Q')).toBeInTheDocument();
    const maintBtns = screen.getAllByRole('button', { name: /Maintenance \(/i });
    await user.click(maintBtns[1]);

    expect(await screen.findByText(/Maintenance Log: KDJ 889Q/i)).toBeInTheDocument();
    expect(screen.getByText(/Hydraulic hoist cylinder seal replacement/i)).toBeInTheDocument();
  });

  it('opens fuel modal and logs a new fuel refill', async () => {
    const user = userEvent.setup();
    renderApp('/vehicles');

    expect(await screen.findByText('KDD 412T')).toBeInTheDocument();
    const fuelBtns = screen.getAllByRole('button', { name: /Fuel \(/i });
    await user.click(fuelBtns[0]);

    expect(await screen.findByText(/Fuel Log: KDD 412T/i)).toBeInTheDocument();
    fireEvent.change(screen.getByPlaceholderText(/Liters \*/i), { target: { value: '95' } });
    fireEvent.change(screen.getByPlaceholderText(/Fuel station/i), { target: { value: 'Total Parklands' } });

    await user.click(screen.getByRole('button', { name: /Save Fuel Record/i }));
    expect(await screen.findByText(/Total Parklands/i)).toBeInTheDocument();
  });
});
