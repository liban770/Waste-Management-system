import { screen, fireEvent } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderApp } from '@/test/test-utils';
import { setStoredToken } from '@/services/apiClient';
import type { Customer } from '@/services/customer.service';
import type { ServiceArea } from '@/services/geography.service';

const mockCustomers: Customer[] = [
  {
    id: 'cust-1',
    organizationId: 'org-1',
    customerNumber: 'CUST-PVT-001',
    name: 'Grand View Towers Body Corporate',
    type: 'COMMERCIAL',
    status: 'ACTIVE',
    contactPerson: 'Alice Wambui',
    phone: '+254-722-100200',
    email: 'facilities@grandviewtowers.com',
    notes: 'High volume commercial cardboard',
    addresses: [
      {
        id: 'addr-1',
        customerId: 'cust-1',
        label: 'Main Loading Dock B1',
        addressLine1: 'Grand View Towers, Parklands Road',
        isPrimary: true,
        serviceArea: {
          id: 'sa-1',
          name: 'Parklands Commercial Sanitation Zone',
          code: 'SA-PVT-PKL01',
        },
      },
    ],
    organization: {
      id: 'org-1',
      name: 'CleanFuture Waste Solutions',
      type: 'PRIVATE_COMPANY',
    },
    createdAt: '2026-11-28T00:00:00.000Z',
    updatedAt: '2026-11-28T00:00:00.000Z',
  },
  {
    id: 'cust-2',
    organizationId: 'org-1',
    customerNumber: 'CUST-RES-002',
    name: 'David Kariuki',
    type: 'RESIDENTIAL',
    status: 'ACTIVE',
    contactPerson: 'David Kariuki',
    phone: '+254-733-400500',
    email: 'david.k@gmail.com',
    addresses: [
      {
        id: 'addr-2',
        customerId: 'cust-2',
        label: 'Home Residence',
        addressLine1: '12 Kileleshwa Lane, House 4B',
        isPrimary: true,
      },
    ],
    organization: {
      id: 'org-1',
      name: 'CleanFuture Waste Solutions',
      type: 'PRIVATE_COMPANY',
    },
    createdAt: '2026-11-28T00:00:00.000Z',
    updatedAt: '2026-11-28T00:00:00.000Z',
  },
];

const mockServiceAreas: ServiceArea[] = [
  {
    id: 'sa-1',
    name: 'Parklands Commercial Sanitation Zone',
    code: 'SA-PVT-PKL01',
    status: 'ACTIVE',
    organizationId: 'org-1',
    createdAt: '2026-11-28T00:00:00.000Z',
    updatedAt: '2026-11-28T00:00:00.000Z',
  },
];

function setupCustomerMockFetch() {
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
            firstName: 'Company',
            lastName: 'Admin',
            isSuperAdmin: false,
            permissions: ['customers:view', 'customers:manage', 'geography:view'],
          },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    }

    if (url.includes('/geography/service-areas')) {
      return new Response(JSON.stringify({ success: true, data: mockServiceAreas }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    if (url.includes('/customers') && method === 'GET') {
      return new Response(
        JSON.stringify({
          success: true,
          data: {
            items: mockCustomers,
            pagination: { page: 1, pageSize: 20, totalItems: mockCustomers.length, totalPages: 1 },
          },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    }

    if (url.includes('/customers') && method === 'POST') {
      const body = JSON.parse(String(init?.body ?? '{}'));
      const created: Customer = {
        id: 'cust-new',
        organizationId: 'org-1',
        customerNumber: body.customerNumber,
        name: body.name,
        type: body.type ?? 'RESIDENTIAL',
        status: body.status ?? 'ACTIVE',
        contactPerson: body.contactPerson ?? null,
        phone: body.phone,
        email: body.email ?? null,
        notes: body.notes ?? null,
        addresses: body.address
          ? [
              {
                id: 'addr-new',
                customerId: 'cust-new',
                label: body.address.label,
                addressLine1: body.address.addressLine1,
                isPrimary: true,
              },
            ]
          : [],
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      return new Response(JSON.stringify({ success: true, data: created }), {
        status: 201,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    return new Response(JSON.stringify({ success: true, data: {} }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  });
}

describe('CustomersPage & Customer Management UI', () => {
  beforeEach(() => {
    setStoredToken('mock.token');
    vi.stubGlobal('fetch', setupCustomerMockFetch());
  });

  afterEach(() => {
    setStoredToken(null);
    vi.restoreAllMocks();
  });

  it('renders customer management dashboard with metrics and customer items', async () => {
    renderApp('/customers');

    expect(await screen.findByRole('heading', { name: /Customer Management/i })).toBeInTheDocument();
    expect(await screen.findByText('Grand View Towers Body Corporate')).toBeInTheDocument();
    expect(screen.getByText('CUST-PVT-001')).toBeInTheDocument();
    expect(screen.getByText('David Kariuki')).toBeInTheDocument();
    expect(screen.getByText('CUST-RES-002')).toBeInTheDocument();
    expect(screen.getByText('Main Loading Dock B1:')).toBeInTheDocument();
  });

  it('filters customers by type', async () => {
    const user = userEvent.setup();
    renderApp('/customers');

    expect(await screen.findByText('Grand View Towers Body Corporate')).toBeInTheDocument();
    expect(screen.getByText('David Kariuki')).toBeInTheDocument();

    // Click 'Residential' filter
    const resFilterBtn = screen.getByRole('button', { name: 'Residential' });
    await user.click(resFilterBtn);

    expect(screen.getByText('David Kariuki')).toBeInTheDocument();
    expect(screen.queryByText('Grand View Towers Body Corporate')).not.toBeInTheDocument();
  });

  it('filters customers by search input', async () => {
    const user = userEvent.setup();
    renderApp('/customers');

    expect(await screen.findByText('Grand View Towers Body Corporate')).toBeInTheDocument();

    const searchInput = screen.getByPlaceholderText(/Search by customer name/i);
    await user.type(searchInput, 'Kariuki');

    expect(screen.getByText('David Kariuki')).toBeInTheDocument();
    expect(screen.queryByText('Grand View Towers Body Corporate')).not.toBeInTheDocument();
  });

  it('opens customer addresses modal and displays location details', async () => {
    const user = userEvent.setup();
    renderApp('/customers');

    expect(await screen.findByText('Grand View Towers Body Corporate')).toBeInTheDocument();

    // Find and click the Addresses button for the first customer
    const addressesButtons = screen.getAllByRole('button', { name: /Addresses/i });
    await user.click(addressesButtons[0]);

    expect(await screen.findByText(/Collection Addresses: Grand View Towers Body Corporate/i)).toBeInTheDocument();
    expect(screen.getByText('Primary Location')).toBeInTheDocument();
    expect(screen.getByText('Grand View Towers, Parklands Road')).toBeInTheDocument();
  });

  it('opens register modal and registers a new customer', async () => {
    const user = userEvent.setup();
    renderApp('/customers');

    expect(await screen.findByRole('heading', { name: /Customer Management/i })).toBeInTheDocument();

    const registerBtn = screen.getByRole('button', { name: /Register Customer/i });
    await user.click(registerBtn);

    expect(await screen.findByText('Register New Customer')).toBeInTheDocument();

    // Fill in required fields using fireEvent for instantaneous input
    const nameInput = screen.getByLabelText(/Customer Name \*/i);
    fireEvent.change(nameInput, { target: { value: 'Starlight International School' } });

    const phoneInput = screen.getByLabelText(/Phone Number \*/i);
    fireEvent.change(phoneInput, { target: { value: '+254-700-555666' } });

    const addressInput = screen.getByLabelText(/Address Line 1 \*/i);
    fireEvent.change(addressInput, { target: { value: 'Plot 89, School Lane, Westlands' } });

    const submitBtn = screen.getByRole('button', { name: /Complete Registration/i });
    await user.click(submitBtn);

    expect(await screen.findByText('Starlight International School')).toBeInTheDocument();
  });
});
