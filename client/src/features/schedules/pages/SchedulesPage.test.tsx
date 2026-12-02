import { screen, fireEvent } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderApp } from '@/test/test-utils';
import { setStoredToken } from '@/services/apiClient';
import type { CollectionSchedule, ScheduleCalendarDay } from '@/services/schedule-route.service';

const mockSchedules: CollectionSchedule[] = [
  {
    id: 'sch-1',
    organizationId: 'org-pvt',
    scheduleCode: 'SCH-PVT-001',
    title: 'Parklands Commercial Recyclables (Mon/Wed/Fri)',
    frequency: 'WEEKLY',
    targetType: 'ROUTE',
    status: 'ACTIVE',
    daysOfWeek: [1, 3, 5],
    startTime: '08:30',
    endTime: '11:30',
    effectiveFrom: '2026-11-01T00:00:00.000Z',
    assignedTeamName: 'Commercial Crew Alpha',
    assignedDriverName: 'Daniel Ochieng',
    assignedVehiclePlate: 'KDD 412T',
    route: { id: 'rt-1', code: 'RT-PVT-WST01', name: 'Westlands Commercial Recycling Route' },
    createdAt: '2026-11-01T00:00:00.000Z',
    updatedAt: '2026-11-01T00:00:00.000Z',
  },
];

const mockCalendar: ScheduleCalendarDay[] = [
  {
    date: '2026-12-02',
    dayOfWeek: 3,
    events: [
      {
        scheduleId: 'sch-1',
        scheduleCode: 'SCH-PVT-001',
        title: 'Parklands Commercial Recyclables (Mon/Wed/Fri)',
        frequency: 'WEEKLY',
        startTime: '08:30',
        endTime: '11:30',
        routeName: 'Westlands Commercial Recycling Route',
        assignedTeamName: 'Commercial Crew Alpha',
        assignedVehiclePlate: 'KDD 412T',
        wasteCategoryName: 'Paper and Cardboard',
        wasteCategoryColor: '#f59e0b',
      },
    ],
  },
];

function setupScheduleMockFetch() {
  let schedulesState = [...mockSchedules];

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
            permissions: ['schedules:view', 'schedules:manage', 'routes:view', 'waste:view'],
          },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    }

    if (url.includes('/schedules/calendar')) {
      return new Response(JSON.stringify({ success: true, data: mockCalendar }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    if (url.includes('/schedules') && method === 'POST') {
      const body = JSON.parse(String(init?.body ?? '{}'));
      const newSch: CollectionSchedule = {
        id: 'sch-new',
        organizationId: 'org-pvt',
        scheduleCode: 'SCH-2026-9999',
        title: body.title,
        frequency: body.frequency,
        targetType: body.targetType,
        status: 'ACTIVE',
        daysOfWeek: body.daysOfWeek ?? [1, 3, 5],
        startTime: body.startTime,
        endTime: body.endTime,
        effectiveFrom: new Date().toISOString(),
        assignedVehiclePlate: body.assignedVehiclePlate ?? null,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      schedulesState = [newSch, ...schedulesState];
      return new Response(JSON.stringify({ success: true, data: newSch }), {
        status: 201,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    if (url.includes('/schedules') && method === 'GET') {
      return new Response(JSON.stringify({ success: true, data: schedulesState }), {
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

describe('SchedulesPage UI', () => {
  beforeEach(() => {
    setStoredToken('mock.token');
    vi.stubGlobal('fetch', setupScheduleMockFetch());
  });

  afterEach(() => {
    setStoredToken(null);
    vi.restoreAllMocks();
  });

  it('renders schedule directory and switches to 7-day calendar view', async () => {
    const user = userEvent.setup();
    renderApp('/schedules');

    expect(await screen.findByRole('heading', { name: /Schedule Management/i })).toBeInTheDocument();
    expect(await screen.findByText('SCH-PVT-001')).toBeInTheDocument();
    expect(screen.getByText(/Parklands Commercial Recyclables/i)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /7-Day Calendar/i }));
    expect(await screen.findByText('2026-12-02')).toBeInTheDocument();
    expect(screen.getByText(/08:30 – 11:30/)).toBeInTheDocument();
  });

  it('creates a new recurring schedule via modal', async () => {
    const user = userEvent.setup();
    renderApp('/schedules');

    expect(await screen.findByText('SCH-PVT-001')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Create Schedule/i }));

    expect(await screen.findByText('Create Collection Schedule')).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText(/Schedule Title \*/i), {
      target: { value: 'Industrial Estate Afternoon Sweep' },
    });

    await user.click(screen.getByRole('button', { name: /Save Schedule/i }));
    expect(await screen.findByText('Industrial Estate Afternoon Sweep')).toBeInTheDocument();
  });
});
