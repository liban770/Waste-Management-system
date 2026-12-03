import { screen, fireEvent } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderApp } from '@/test/test-utils';
import { setStoredToken } from '@/services/apiClient';
import type { ManagedUser } from '@/services/user.service';

const mockUsers: ManagedUser[] = [
  {
    id: 'u-admin',
    email: 'company.admin@cleanfuture.com',
    firstName: 'Marcus',
    lastName: 'Vance',
    status: 'ACTIVE',
    isSuperAdmin: false,
    createdAt: '2026-11-25T00:00:00.000Z',
    updatedAt: '2026-11-25T00:00:00.000Z',
    memberships: [
      {
        id: 'm-1',
        organizationId: 'org-cf',
        roleTitle: 'Company Admin',
        status: 'ACTIVE',
        organization: { id: 'org-cf', name: 'CleanFuture Waste Solutions', type: 'PRIVATE_COMPANY' },
        membershipRoles: [
          { role: { id: 'r-1', code: 'COMPANY_ADMIN', name: 'Company Administrator', isSystem: true } },
        ],
      },
    ],
  },
  {
    id: 'u-staff',
    email: 'ops@cleanfuture.com',
    firstName: 'Grace',
    lastName: 'Wanjiku',
    status: 'ACTIVE',
    isSuperAdmin: false,
    createdAt: '2026-11-28T00:00:00.000Z',
    updatedAt: '2026-11-28T00:00:00.000Z',
    memberships: [
      {
        id: 'm-2',
        organizationId: 'org-cf',
        roleTitle: 'Supervisor',
        status: 'ACTIVE',
        organization: { id: 'org-cf', name: 'CleanFuture Waste Solutions', type: 'PRIVATE_COMPANY' },
        membershipRoles: [
          { role: { id: 'r-2', code: 'SUPERVISOR', name: 'Supervisor', isSystem: true } },
        ],
      },
    ],
  },
];

function setupUsersMockFetch() {
  let state = [...mockUsers];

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
            permissions: ['users:view', 'users:manage', 'roles:view'],
          },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    }

    if (url.includes('/roles') && method === 'GET') {
      return new Response(
        JSON.stringify({
          success: true,
          data: [{ id: 'r-2', code: 'SUPERVISOR', name: 'Supervisor', isSystem: true }],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    }

    if (url.includes('/users/u-staff') && method === 'PATCH') {
      state = state.map((u) => (u.id === 'u-staff' ? { ...u, status: 'SUSPENDED' } : u));
      return new Response(JSON.stringify({ success: true, data: state[1] }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    if (url.includes('/users') && method === 'POST') {
      const body = JSON.parse(String(init?.body ?? '{}'));
      const created: ManagedUser = {
        id: 'u-new',
        email: body.email,
        firstName: body.firstName,
        lastName: body.lastName,
        status: 'ACTIVE',
        isSuperAdmin: false,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        memberships: [],
      };
      state = [created, ...state];
      return new Response(JSON.stringify({ success: true, data: created }), {
        status: 201,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    if (url.includes('/users') && method === 'GET') {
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

describe('UsersPage UI', () => {
  beforeEach(() => {
    setStoredToken('mock.token');
    vi.stubGlobal('fetch', setupUsersMockFetch());
  });

  afterEach(() => {
    setStoredToken(null);
    vi.restoreAllMocks();
  });

  it('renders users, suspends staff account, and creates a new staff user', async () => {
    const user = userEvent.setup();
    renderApp('/users');

    expect(await screen.findByRole('heading', { name: /User Management/i })).toBeInTheDocument();
    expect(await screen.findByText('ops@cleanfuture.com')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /^Suspend$/i }));
    expect(await screen.findByRole('button', { name: /^Activate$/i })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Add Staff User/i }));
    fireEvent.change(screen.getByLabelText(/First Name \*/i), { target: { value: 'Peter' } });
    fireEvent.change(screen.getByLabelText(/Last Name \*/i), { target: { value: 'Otieno' } });
    fireEvent.change(screen.getByLabelText(/Email Address \*/i), { target: { value: 'peter@cleanfuture.com' } });
    fireEvent.change(screen.getByLabelText(/Temporary Password \*/i), { target: { value: 'StrongPass@2026!' } });
    fireEvent.change(screen.getByLabelText(/RBAC Role \*/i), { target: { value: 'r-2' } });
    await user.click(screen.getByRole('button', { name: /Create User/i }));

    expect(await screen.findByText('peter@cleanfuture.com')).toBeInTheDocument();
  });
});
