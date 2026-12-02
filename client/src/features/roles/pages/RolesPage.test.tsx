import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderApp } from '@/test/test-utils';
import { setStoredToken } from '@/services/apiClient';
import type { Role, Permission } from '@/types/auth';

const mockPermissions: Permission[] = [
  { id: 'p1', code: 'roles:view', name: 'View Roles', module: 'roles', createdAt: '2026-11-25T00:00:00Z' },
  { id: 'p2', code: 'roles:manage', name: 'Manage Roles', module: 'roles', createdAt: '2026-11-25T00:00:00Z' },
  { id: 'p3', code: 'collections:view', name: 'View Collections', module: 'collections', createdAt: '2026-11-25T00:00:00Z' },
];

const mockRoles: Role[] = [
  {
    id: 'r1',
    name: 'Super Administrator',
    code: 'SUPER_ADMIN',
    description: 'Full platform access across all organizations',
    isSystem: true,
    organizationId: null,
    rolePermissions: [
      { permission: { code: 'roles:view', name: 'View Roles', module: 'roles' } },
      { permission: { code: 'roles:manage', name: 'Manage Roles', module: 'roles' } },
    ],
    _count: { membershipRoles: 1 },
    createdAt: '2026-11-25T00:00:00Z',
    updatedAt: '2026-11-25T00:00:00Z',
  },
  {
    id: 'r2',
    name: 'Waste Operations Supervisor',
    code: 'OPS_SUPERVISOR',
    description: 'Custom supervisor role for morning shifts',
    isSystem: false,
    organizationId: 'org-1',
    rolePermissions: [
      { permission: { code: 'collections:view', name: 'View Collections', module: 'collections' } },
    ],
    _count: { membershipRoles: 4 },
    createdAt: '2026-11-25T00:00:00Z',
    updatedAt: '2026-11-25T00:00:00Z',
  },
];

function setupRolesMockFetch() {
  return vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    const method = init?.method ?? 'GET';

    if (url.endsWith('/auth/me')) {
      return new Response(
        JSON.stringify({
          success: true,
          data: {
            id: 'u1',
            email: 'admin@metrocity.gov',
            firstName: 'City',
            lastName: 'Admin',
            isSuperAdmin: false,
            permissions: ['roles:view', 'roles:manage'],
          },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      );
    }

    if (url.includes('/roles/permissions')) {
      return new Response(
        JSON.stringify({ success: true, data: mockPermissions }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      );
    }

    if (url.includes('/roles') && method === 'GET') {
      return new Response(
        JSON.stringify({ success: true, data: mockRoles }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      );
    }

    return new Response(JSON.stringify({ success: true, data: {} }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  });
}

describe('RolesPage & RBAC UI', () => {
  beforeEach(() => {
    setStoredToken('mock.token');
    vi.stubGlobal('fetch', setupRolesMockFetch());
  });

  afterEach(() => {
    setStoredToken(null);
    vi.restoreAllMocks();
  });

  it('renders roles and distinguishes system vs custom roles', async () => {
    renderApp('/roles');

    // Expect header
    expect(await screen.findByRole('heading', { name: /Roles & Permissions/i })).toBeInTheDocument();

    // Expect roles list
    expect(await screen.findByText('Super Administrator')).toBeInTheDocument();
    expect(await screen.findByText('SUPER_ADMIN')).toBeInTheDocument();
    expect(await screen.findByText('Waste Operations Supervisor')).toBeInTheDocument();
    expect(await screen.findByText('OPS_SUPERVISOR')).toBeInTheDocument();

    // Expect badges
    expect(screen.getByText('System')).toBeInTheDocument();
    expect(screen.getByText('Custom')).toBeInTheDocument();
  });

  it('filters roles via search input', async () => {
    const user = userEvent.setup();
    renderApp('/roles');

    expect(await screen.findByText('Super Administrator')).toBeInTheDocument();
    expect(await screen.findByText('Waste Operations Supervisor')).toBeInTheDocument();

    const searchInput = screen.getByPlaceholderText(/Search roles/i);
    await user.type(searchInput, 'Supervisor');

    expect(screen.getByText('Waste Operations Supervisor')).toBeInTheDocument();
    expect(screen.queryByText('Super Administrator')).not.toBeInTheDocument();
  });

  it('opens permissions details modal when clicking View Permissions', async () => {
    const user = userEvent.setup();
    renderApp('/roles');

    const viewButtons = await screen.findAllByRole('button', { name: /View Permissions/i });
    expect(viewButtons.length).toBeGreaterThan(0);

    await user.click(viewButtons[0]);

    // Modal title should contain the role name
    const headings = await screen.findAllByRole('heading', { name: /Super Administrator/i });
    expect(headings.length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText(/Assigned Permissions/i)).toBeInTheDocument();
  });
});
