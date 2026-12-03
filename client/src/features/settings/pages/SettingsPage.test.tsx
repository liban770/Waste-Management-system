import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderApp } from '@/test/test-utils';
import { setStoredToken } from '@/services/apiClient';

function setupSettingsMockFetch() {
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
            permissions: ['settings:view', 'settings:manage', 'audit-logs:view'],
          },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    }

    if (url.includes('/settings/organization') && method === 'PATCH') {
      const body = JSON.parse(String(init?.body ?? '{}'));
      return new Response(
        JSON.stringify({
          success: true,
          data: {
            id: 'org-cf',
            name: body.name || 'CleanFuture Waste Solutions',
            type: 'PRIVATE_COMPANY',
            status: 'ACTIVE',
            registrationNumber: 'PVT-CF-2026',
            email: body.email || 'info@cleanfuture.com',
            phone: body.phone || '+254-700-111222',
            city: body.city || 'Nairobi',
          },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    }

    if (url.includes('/settings/organization')) {
      return new Response(
        JSON.stringify({
          success: true,
          data: {
            id: 'org-cf',
            name: 'CleanFuture Waste Solutions',
            type: 'PRIVATE_COMPANY',
            status: 'ACTIVE',
            registrationNumber: 'PVT-CF-2026',
            email: 'info@cleanfuture.com',
            phone: '+254-700-111222',
            city: 'Nairobi',
          },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    }

    if (url.includes('/settings/audit-logs')) {
      return new Response(
        JSON.stringify({
          success: true,
          data: [
            {
              id: 'log-1',
              action: 'INVOICE_CREATED',
              entity: 'Invoice',
              ipAddress: '127.0.0.1',
              createdAt: '2026-12-03T08:00:00.000Z',
              user: { id: 'u-admin', firstName: 'Marcus', lastName: 'Vance', email: 'company.admin@cleanfuture.com' },
            },
          ],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    }

    return new Response(JSON.stringify({ success: true, data: [] }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  });
}

describe('SettingsPage & Audit Logs UI', () => {
  beforeEach(() => {
    setStoredToken('mock.token');
    vi.stubGlobal('fetch', setupSettingsMockFetch());
  });

  afterEach(() => {
    setStoredToken(null);
    vi.restoreAllMocks();
  });

  it('saves organization settings, inspects audit logs, and displays hardening controls', async () => {
    const user = userEvent.setup();
    renderApp('/settings');

    expect(await screen.findByRole('heading', { name: /Settings & Security Audit/i })).toBeInTheDocument();
    expect(await screen.findByDisplayValue('CleanFuture Waste Solutions')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Save Organization Profile/i }));
    expect(await screen.findByText(/Organization profile settings saved/i)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Audit Logs \(1\)/i }));
    expect(await screen.findByText('INVOICE_CREATED')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /System & Security/i }));
    expect(await screen.findByText(/Production Security Hardening Controls/i)).toBeInTheDocument();
  });
});
