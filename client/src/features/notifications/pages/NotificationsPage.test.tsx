import { screen, fireEvent } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderApp } from '@/test/test-utils';
import { setStoredToken } from '@/services/apiClient';
import type {
  NotificationItem,
  NotificationSummary,
  Announcement,
  NotificationPreference,
} from '@/services/notification.service';

const mockNotifications: NotificationItem[] = [
  {
    id: 'notif-1',
    organizationId: 'org-mun',
    recipientId: 'u-mun',
    type: 'COMPLAINT_ALERT',
    priority: 'URGENT',
    channel: 'IN_APP',
    title: 'Critical Illegal Dumping Hotspot Assigned (DMP-MUN-001)',
    message: 'Unlicensed debris near River Road storm drain assigned to squad 1.',
    actionUrl: '/complaints',
    isRead: false,
    createdAt: '2026-12-03T06:00:00.000Z',
  },
];

const mockAnnouncements: Announcement[] = [
  {
    id: 'ann-1',
    organizationId: 'org-mun',
    title: 'December Holiday Municipal Collection Schedule Notice',
    body: 'Shifts start 30 minutes earlier during December holiday weeks.',
    priority: 'HIGH',
    recipientCount: 12,
    publishedAt: '2026-12-03T05:00:00.000Z',
    organization: { id: 'org-mun', name: 'Metro City Sanitation Board', type: 'MUNICIPALITY' },
  },
];

const mockPrefs: NotificationPreference = {
  id: 'pref-1',
  userId: 'u-mun',
  inAppEnabled: true,
  emailEnabled: true,
  smsEnabled: false,
  billingAlerts: true,
  collectionAlerts: true,
  complaintAlerts: true,
  contractAlerts: true,
  fleetAlerts: true,
  announcementsEnabled: true,
};

function setupNotificationsMockFetch() {
  let notifsState = [...mockNotifications];
  let annsState = [...mockAnnouncements];
  let prefsState = { ...mockPrefs };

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
            permissions: ['settings:manage', 'complaints:manage', 'billing:manage', 'contracts:manage'],
          },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    }

    if (url.includes('/notifications/summary')) {
      const unread = notifsState.filter((n) => !n.isRead).length;
      const summary: NotificationSummary = {
        total: notifsState.length,
        unreadCount: unread,
        urgentUnreadCount: unread,
        announcementCount: annsState.length,
        byType: { COMPLAINT_ALERT: 1 },
      };
      return new Response(JSON.stringify({ success: true, data: summary }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    if (url.includes('/notifications/preferences') && method === 'PATCH') {
      const body = JSON.parse(String(init?.body ?? '{}'));
      prefsState = { ...prefsState, ...body };
      return new Response(JSON.stringify({ success: true, data: prefsState }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    if (url.includes('/notifications/preferences') && method === 'GET') {
      return new Response(JSON.stringify({ success: true, data: prefsState }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    if (url.includes('/notifications/announcements') && method === 'POST') {
      const body = JSON.parse(String(init?.body ?? '{}'));
      const created: Announcement = {
        id: 'ann-2',
        organizationId: 'org-mun',
        title: body.title,
        body: body.body,
        priority: body.priority,
        recipientCount: 8,
        publishedAt: new Date().toISOString(),
        organization: { id: 'org-mun', name: 'Metro City Sanitation Board', type: 'MUNICIPALITY' },
      };
      annsState = [created, ...annsState];
      return new Response(JSON.stringify({ success: true, data: created }), {
        status: 201,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    if (url.includes('/notifications/announcements') && method === 'GET') {
      return new Response(JSON.stringify({ success: true, data: annsState }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    if (url.includes('/notifications/notif-1/read') && method === 'PATCH') {
      notifsState = notifsState.map((n) => (n.id === 'notif-1' ? { ...n, isRead: true } : n));
      return new Response(JSON.stringify({ success: true, data: notifsState[0] }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    if (url.includes('/notifications') && method === 'GET') {
      return new Response(JSON.stringify({ success: true, data: notifsState }), {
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

describe('NotificationsPage & Communication UI', () => {
  beforeEach(() => {
    setStoredToken('mock.token');
    vi.stubGlobal('fetch', setupNotificationsMockFetch());
  });

  afterEach(() => {
    setStoredToken(null);
    vi.restoreAllMocks();
  });

  it('renders inbox alerts, marks notification read, and broadcasts a new announcement', async () => {
    const user = userEvent.setup();
    renderApp('/notifications');

    expect(
      await screen.findByRole('heading', { name: /Notifications & Communication/i })
    ).toBeInTheDocument();
    expect(
      await screen.findByText(/Critical Illegal Dumping Hotspot Assigned \(DMP-MUN-001\)/i)
    ).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /^Mark Read$/i }));
    expect(screen.queryByRole('button', { name: /^Mark Read$/i })).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Broadcast Announcement/i }));
    fireEvent.change(screen.getByLabelText(/Announcement Title \*/i), {
      target: { value: 'Rainy Season Route Advisory' },
    });
    fireEvent.change(screen.getByLabelText(/Message Body \*/i), {
      target: { value: 'Drivers should use paved bypass roads during heavy downpours.' },
    });
    await user.click(screen.getByRole('button', { name: /Publish Broadcast/i }));

    await user.click(await screen.findByRole('button', { name: /Announcements \(2\)/i }));
    expect(await screen.findByText('Rainy Season Route Advisory')).toBeInTheDocument();
  });

  it('switches to Preferences tab and toggles SMS alerts', async () => {
    const user = userEvent.setup();
    renderApp('/notifications');

    expect(await screen.findByText(/Critical Illegal Dumping Hotspot Assigned/i)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /^Preferences$/i }));

    const smsCheckbox = await screen.findByLabelText(/SMS Emergency Dispatch Alerts/i);
    expect(smsCheckbox).not.toBeChecked();
    await user.click(smsCheckbox);
    expect(await screen.findByText(/Notification preferences saved/i)).toBeInTheDocument();
  });
});
