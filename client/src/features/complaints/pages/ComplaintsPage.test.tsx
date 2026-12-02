import { screen, fireEvent } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderApp } from '@/test/test-utils';
import { setStoredToken } from '@/services/apiClient';
import type { Complaint, ComplaintSummary } from '@/services/complaint.service';

const mockComplaints: Complaint[] = [
  {
    id: 'cmp-1',
    organizationId: 'org-mun',
    ticketNumber: 'DMP-MUN-001',
    category: 'ILLEGAL_DUMPING',
    severity: 'CRITICAL',
    status: 'ASSIGNED',
    isIllegalDumping: true,
    title: 'Unlicensed construction debris near storm drain',
    description: 'Two truckloads of demolition rubble dumped overnight.',
    reporterName: 'David Njoroge',
    locationAddress: 'River Road Drainage Reserve',
    latitude: -1.2841,
    longitude: 36.8285,
    assignedTeam: { id: 't-1', teamCode: 'TEAM-MUN-CBD1', name: 'CBD Sanitation Squad 1' },
    _count: { comments: 1 },
    createdAt: '2026-12-02T00:00:00.000Z',
    updatedAt: '2026-12-02T00:00:00.000Z',
  },
];

const mockSummary: ComplaintSummary = {
  total: 1,
  openCount: 0,
  inProgressCount: 1,
  resolvedCount: 0,
  illegalDumpingCount: 1,
  criticalOpenCount: 1,
  resolutionRatePercent: 0,
};

function setupComplaintsMockFetch() {
  let state = [...mockComplaints];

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
            permissions: ['complaints:view', 'complaints:create', 'complaints:manage', 'employees:view'],
          },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    }

    if (url.includes('/complaints/summary')) {
      return new Response(JSON.stringify({ success: true, data: mockSummary }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    if (url.includes('/complaints') && method === 'POST' && url.endsWith('/status')) {
      state = state.map((c) => (c.id === 'cmp-1' ? { ...c, status: 'RESOLVED' } : c));
      return new Response(JSON.stringify({ success: true, data: state[0] }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    if (url.includes('/complaints') && method === 'POST') {
      const body = JSON.parse(String(init?.body ?? '{}'));
      const created: Complaint = {
        id: 'cmp-2',
        organizationId: 'org-mun',
        ticketNumber: 'DMP-2026-9999',
        category: body.category,
        severity: body.severity,
        status: 'OPEN',
        isIllegalDumping: body.category === 'ILLEGAL_DUMPING',
        title: body.title,
        description: body.description,
        reporterName: body.reporterName,
        locationAddress: body.locationAddress,
        _count: { comments: 0 },
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      state = [created, ...state];
      return new Response(JSON.stringify({ success: true, data: created }), {
        status: 201,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    if (url.includes('/complaints') && method === 'GET') {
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

describe('ComplaintsPage & Illegal Dumping UI', () => {
  beforeEach(() => {
    setStoredToken('mock.token');
    vi.stubGlobal('fetch', setupComplaintsMockFetch());
  });

  afterEach(() => {
    setStoredToken(null);
    vi.restoreAllMocks();
  });

  it('renders geo-tagged illegal dumping reports and resolves a ticket', async () => {
    const user = userEvent.setup();
    renderApp('/complaints');

    expect(await screen.findByRole('heading', { name: /Complaints & Illegal Dumping/i })).toBeInTheDocument();
    expect(await screen.findByText('DMP-MUN-001')).toBeInTheDocument();
    expect(screen.getByText('Illegal Dumping Hotspot')).toBeInTheDocument();
    expect(screen.getByText(/-1.2841, 36.8285/)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /^Resolve$/i }));
    fireEvent.change(screen.getByLabelText(/Resolution Summary \*/i), {
      target: { value: 'Cleared rubble with tipper truck.' },
    });
    await user.click(screen.getByRole('button', { name: /Mark Resolved/i }));

    expect(await screen.findByText('RESOLVED')).toBeInTheDocument();
  });

  it('submits a new complaint via modal', async () => {
    const user = userEvent.setup();
    renderApp('/complaints');

    expect(await screen.findByText('DMP-MUN-001')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Log Report \/ Complaint/i }));

    fireEvent.change(screen.getByLabelText(/Incident Title \*/i), {
      target: { value: 'Overflowing market dumpster on Luthuli Ave' },
    });
    fireEvent.change(screen.getByLabelText(/Description \*/i), {
      target: { value: 'Public skip bin has overflowed onto pedestrian walkway.' },
    });
    fireEvent.change(screen.getByLabelText(/Reporter Name \*/i), { target: { value: 'Grace Achieng' } });
    fireEvent.change(screen.getByLabelText(/Location Address \*/i), { target: { value: 'Luthuli Ave Corner' } });

    await user.click(screen.getByRole('button', { name: /Submit Ticket/i }));
    expect(await screen.findByText('Overflowing market dumpster on Luthuli Ave')).toBeInTheDocument();
  });
});
