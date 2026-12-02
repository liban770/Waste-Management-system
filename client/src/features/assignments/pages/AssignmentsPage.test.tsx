import { screen, fireEvent } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderApp } from '@/test/test-utils';
import { setStoredToken } from '@/services/apiClient';
import type { OperationalAssignment, AssignmentSummary } from '@/services/assignment.service';

const mockAssignments: OperationalAssignment[] = [
  {
    id: 'asn-1',
    organizationId: 'org-pvt',
    assignmentCode: 'ASN-PVT-001',
    title: 'Parklands Commercial Recyclables Dispatch',
    assignmentDate: '2026-12-02T00:00:00.000Z',
    shiftType: 'MORNING',
    startTime: '08:30',
    endTime: '11:30',
    status: 'SCHEDULED',
    team: { id: 't-1', teamCode: 'TEAM-CF-ALPHA', name: 'Commercial Crew Alpha', shiftType: 'MORNING' },
    driver: {
      id: 'e-1',
      employeeNumber: 'EMP-CF-001',
      firstName: 'Daniel',
      lastName: 'Ochieng',
      phone: '+254-722-550660',
    },
    vehicle: {
      id: 'v-1',
      registrationNumber: 'KDD 412T',
      make: 'Mercedes-Benz',
      model: 'Atego',
      status: 'AVAILABLE',
      capacityTonnes: 12.5,
    },
    route: {
      id: 'r-1',
      code: 'RT-PVT-WST01',
      name: 'Westlands Commercial Recycling Route',
      startLocation: 'Yard',
      endLocation: 'MRF',
    },
    createdAt: '2026-12-02T00:00:00.000Z',
    updatedAt: '2026-12-02T00:00:00.000Z',
  },
];

const mockSummary: AssignmentSummary = {
  totalAssignments: 1,
  activeCount: 1,
  byStatus: {
    SCHEDULED: 1,
    DISPATCHED: 0,
    IN_PROGRESS: 0,
    COMPLETED: 0,
    CANCELLED: 0,
  },
};

function setupAssignmentMockFetch() {
  let state = [...mockAssignments];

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
            permissions: ['assignments:view', 'assignments:manage', 'employees:view', 'vehicles:view', 'routes:view'],
          },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    }

    if (url.includes('/assignments/summary')) {
      return new Response(JSON.stringify({ success: true, data: mockSummary }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    if (url.includes('/assignments/') && url.endsWith('/dispatch') && method === 'POST') {
      state = state.map((a) => (a.id === 'asn-1' ? { ...a, status: 'DISPATCHED' } : a));
      return new Response(JSON.stringify({ success: true, data: state[0] }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    if (url.includes('/assignments') && method === 'POST') {
      const body = JSON.parse(String(init?.body ?? '{}'));
      const created: OperationalAssignment = {
        id: 'asn-2',
        organizationId: 'org-pvt',
        assignmentCode: 'ASN-2026-8888',
        title: body.title,
        assignmentDate: body.assignmentDate,
        shiftType: body.shiftType,
        startTime: body.startTime,
        endTime: body.endTime,
        status: 'SCHEDULED',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      state = [created, ...state];
      return new Response(JSON.stringify({ success: true, data: created }), {
        status: 201,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    if (url.includes('/assignments') && method === 'GET') {
      return new Response(JSON.stringify({ success: true, data: state }), {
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

describe('AssignmentsPage & Dispatch Board UI', () => {
  beforeEach(() => {
    setStoredToken('mock.token');
    vi.stubGlobal('fetch', setupAssignmentMockFetch());
  });

  afterEach(() => {
    setStoredToken(null);
    vi.restoreAllMocks();
  });

  it('renders dispatch board with crew, driver, vehicle, and dispatches scheduled unit', async () => {
    const user = userEvent.setup();
    renderApp('/assignments');

    expect(await screen.findByRole('heading', { name: /Operational Assignments & Dispatch/i })).toBeInTheDocument();
    expect(await screen.findByText('ASN-PVT-001')).toBeInTheDocument();
    expect(screen.getByText(/Commercial Crew Alpha/i)).toBeInTheDocument();
    expect(screen.getByText(/KDD 412T/i)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /^Dispatch$/i }));
    expect(await screen.findByRole('button', { name: /^Complete$/i })).toBeInTheDocument();
  });

  it('creates a new operational dispatch via modal', async () => {
    const user = userEvent.setup();
    renderApp('/assignments');

    expect(await screen.findByText('ASN-PVT-001')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /New Dispatch Assignment/i }));

    fireEvent.change(screen.getByLabelText(/Dispatch Title \*/i), {
      target: { value: 'Kilimani Evening Recycling Shift' },
    });

    await user.click(screen.getByRole('button', { name: /Create Dispatch/i }));
    expect(await screen.findByText('Kilimani Evening Recycling Shift')).toBeInTheDocument();
  });
});
