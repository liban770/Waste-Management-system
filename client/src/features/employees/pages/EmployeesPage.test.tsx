import { screen, fireEvent } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderApp } from '@/test/test-utils';
import { setStoredToken } from '@/services/apiClient';
import type { Employee, CollectionTeam, WorkforceSummary } from '@/services/employee.service';

const mockEmployees: Employee[] = [
  {
    id: 'emp-1',
    organizationId: 'org-pvt',
    employeeNumber: 'EMP-CF-001',
    firstName: 'Daniel',
    lastName: 'Ochieng',
    email: 'd.ochieng@cleanfuture.com',
    phone: '+254-722-550660',
    department: 'FLEET_LOGISTICS',
    position: 'DRIVER',
    employmentStatus: 'ACTIVE',
    shiftType: 'MORNING',
    hireDate: '2023-01-15T00:00:00.000Z',
    licenseNumber: 'DL-KE-992341',
    licenseClass: 'Class CE',
    licenseExpiry: '2027-11-30T00:00:00.000Z',
    teamMemberships: [
      {
        id: 'tm-1',
        roleInTeam: 'DRIVER',
        team: { id: 'team-1', teamCode: 'TEAM-CF-ALPHA', name: 'Commercial Crew Alpha', shiftType: 'MORNING' },
      },
    ],
    createdAt: '2023-01-15T00:00:00.000Z',
    updatedAt: '2023-01-15T00:00:00.000Z',
  },
];

const mockTeams: CollectionTeam[] = [
  {
    id: 'team-1',
    organizationId: 'org-pvt',
    teamCode: 'TEAM-CF-ALPHA',
    name: 'Commercial Crew Alpha',
    description: 'Westlands commercial recycling crew',
    shiftType: 'MORNING',
    isActive: true,
    members: [
      {
        id: 'tm-1',
        employeeId: 'emp-1',
        roleInTeam: 'DRIVER',
        employee: {
          id: 'emp-1',
          employeeNumber: 'EMP-CF-001',
          firstName: 'Daniel',
          lastName: 'Ochieng',
          position: 'DRIVER',
          employmentStatus: 'ACTIVE',
          phone: '+254-722-550660',
        },
      },
    ],
    createdAt: '2023-01-15T00:00:00.000Z',
    updatedAt: '2023-01-15T00:00:00.000Z',
  },
];

const mockSummary: WorkforceSummary = {
  totalEmployees: 1,
  activeCount: 1,
  onLeaveCount: 0,
  driversCount: 1,
  collectorsCount: 0,
  activeTeamsCount: 1,
  expiringLicensesCount: 0,
};

function setupEmployeeMockFetch() {
  let employeesState = [...mockEmployees];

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
            permissions: ['employees:view', 'employees:manage'],
          },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    }

    if (url.includes('/employees/summary')) {
      return new Response(JSON.stringify({ success: true, data: mockSummary }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    if (url.includes('/employees/teams')) {
      return new Response(JSON.stringify({ success: true, data: mockTeams }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    if (url.includes('/employees') && method === 'POST') {
      const body = JSON.parse(String(init?.body ?? '{}'));
      const created: Employee = {
        id: 'emp-new',
        organizationId: 'org-pvt',
        employeeNumber: 'EMP-2026-5555',
        firstName: body.firstName,
        lastName: body.lastName,
        phone: body.phone,
        department: body.department,
        position: body.position,
        employmentStatus: 'ACTIVE',
        shiftType: body.shiftType,
        hireDate: new Date().toISOString(),
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      employeesState = [created, ...employeesState];
      return new Response(JSON.stringify({ success: true, data: created }), {
        status: 201,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    if (url.includes('/employees') && method === 'GET') {
      return new Response(JSON.stringify({ success: true, data: employeesState }), {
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

describe('EmployeesPage & Collection Teams UI', () => {
  beforeEach(() => {
    setStoredToken('mock.token');
    vi.stubGlobal('fetch', setupEmployeeMockFetch());
  });

  afterEach(() => {
    setStoredToken(null);
    vi.restoreAllMocks();
  });

  it('renders workforce directory with license info and switches to collection teams tab', async () => {
    const user = userEvent.setup();
    renderApp('/employees');

    expect(await screen.findByRole('heading', { name: /Employee Management/i })).toBeInTheDocument();
    expect(await screen.findByText('Daniel Ochieng')).toBeInTheDocument();
    expect(screen.getByText(/DL-KE-992341/)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Collection Teams/i }));
    expect(await screen.findByText('TEAM-CF-ALPHA')).toBeInTheDocument();
    expect(screen.getByText('Commercial Crew Alpha')).toBeInTheDocument();
  });

  it('registers a new employee via modal', async () => {
    const user = userEvent.setup();
    renderApp('/employees');

    expect(await screen.findByText('Daniel Ochieng')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Register Employee/i }));

    fireEvent.change(screen.getByLabelText(/First Name \*/i), { target: { value: 'Esther' } });
    fireEvent.change(screen.getByLabelText(/Last Name \*/i), { target: { value: 'Wanjiku' } });
    fireEvent.change(screen.getByLabelText(/Phone \*/i), { target: { value: '+254-711-888999' } });

    await user.click(screen.getByRole('button', { name: /Save Employee/i }));
    expect(await screen.findByText('Esther Wanjiku')).toBeInTheDocument();
  });
});
