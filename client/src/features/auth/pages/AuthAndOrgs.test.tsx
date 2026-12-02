import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderApp } from '@/test/test-utils';
import { setStoredToken } from '@/services/apiClient';

function mockAuthFetch() {
  return vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    const method = init?.method ?? 'GET';

    if (url.endsWith('/auth/login') && method === 'POST') {
      const body = JSON.parse(init?.body as string);
      if (body.password === 'WrongPassword!') {
        return new Response(
          JSON.stringify({ success: false, error: { code: 'UNAUTHORIZED', message: 'Invalid email or password' } }),
          { status: 401, headers: { 'Content-Type': 'application/json' } },
        );
      }
      return new Response(
        JSON.stringify({
          success: true,
          data: {
            accessToken: 'mock.access.token',
            user: {
              id: 'user-1',
              email: body.email,
              firstName: 'Test',
              lastName: 'User',
              isSuperAdmin: true,
              status: 'ACTIVE',
            },
          },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      );
    }

    if (url.endsWith('/auth/register') && method === 'POST') {
      return new Response(
        JSON.stringify({
          success: true,
          data: {
            organization: { id: 'org-1', name: 'New Waste Org' },
            user: { id: 'user-2', email: 'admin@newwaste.org' },
          },
        }),
        { status: 201, headers: { 'Content-Type': 'application/json' } },
      );
    }

    if (url.includes('/organizations')) {
      return new Response(
        JSON.stringify({
          success: true,
          data: [
            {
              id: 'org-1',
              name: 'Metro City Sanitation',
              type: 'MUNICIPALITY',
              status: 'ACTIVE',
              registrationNumber: 'MUN-001',
              email: 'contact@metro.gov',
              phone: '+1-555-0100',
              createdAt: '2026-01-01T00:00:00Z',
              updatedAt: '2026-01-01T00:00:00Z',
            },
          ],
          meta: { pagination: { page: 1, pageSize: 20, totalItems: 1, totalPages: 1 } },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      );
    }

    if (url.endsWith('/auth/me')) {
      const headers = init?.headers as Record<string, string> | undefined;
      const authHeader = headers?.Authorization ?? headers?.authorization;
      if (authHeader) {
        return new Response(
          JSON.stringify({
            success: true,
            data: {
              id: 'u-admin',
              email: 'superadmin@ecotrack.gov',
              firstName: 'Super',
              lastName: 'Admin',
              isSuperAdmin: true,
              permissions: ['organizations:view'],
            },
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        );
      }
      return new Response(
        JSON.stringify({
          success: false,
          error: { code: 'UNAUTHORIZED', message: 'Authentication required' },
        }),
        { status: 401, headers: { 'Content-Type': 'application/json' } },
      );
    }

    return new Response(JSON.stringify({ success: true, data: {} }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  });
}

describe('Authentication & Registration UI', () => {
  beforeEach(() => {
    vi.stubGlobal('fetch', mockAuthFetch());
  });
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('submits login form and displays error on unauthorized response', async () => {
    const user = userEvent.setup();
    renderApp('/login');

    await user.type(screen.getByLabelText('Email'), 'superadmin@ecotrack.gov');
    await user.type(screen.getByLabelText('Password'), 'WrongPassword!');
    await user.click(screen.getByRole('button', { name: /sign in/i }));

    expect(await screen.findByText('Invalid email or password')).toBeInTheDocument();
  });

  it('renders organization registration page and validates required fields', async () => {
    const user = userEvent.setup();
    renderApp('/register');

    expect(screen.getByRole('heading', { name: 'Register an Organization' })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /submit organization application/i }));

    expect(await screen.findByText('First name is required')).toBeInTheDocument();
    expect(screen.getByText('Last name is required')).toBeInTheDocument();
  });

  it('renders organizations list page', async () => {
    setStoredToken('mock.auth.token');
    renderApp('/organizations');

    expect(await screen.findByRole('heading', { level: 1, name: 'Organizations' })).toBeInTheDocument();
    expect(await screen.findByText('Metro City Sanitation')).toBeInTheDocument();
    expect(screen.getByText('Reg: MUN-001 · Global')).toBeInTheDocument();
    setStoredToken(null);
  });
});
