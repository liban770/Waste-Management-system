import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { prisma } from '../src/config/database.js';

const app = createApp();

let superAdminToken: string;
let municipalAdminToken: string;
let companyAdminToken: string;

let createdCustomerId: string;
let createdAddressId: string;

beforeAll(async () => {
  // Login Super Admin
  const saRes = await request(app)
    .post('/api/v1/auth/login')
    .send({ email: 'superadmin@ecotrack.gov', password: 'Admin@EcoTrack2026!' });
  superAdminToken = saRes.body.data.accessToken;

  // Login Municipal Admin
  const maRes = await request(app)
    .post('/api/v1/auth/login')
    .send({ email: 'municipal.admin@metrocity.gov', password: 'Admin@EcoTrack2026!' });
  municipalAdminToken = maRes.body.data.accessToken;

  // Login Company Admin
  const caRes = await request(app)
    .post('/api/v1/auth/login')
    .send({ email: 'company.admin@cleanfuture.com', password: 'Admin@EcoTrack2026!' });
  companyAdminToken = caRes.body.data.accessToken;
});

afterAll(async () => {
  if (createdCustomerId) {
    await prisma.customerAddress.deleteMany({ where: { customerId: createdCustomerId } });
    await prisma.customer.deleteMany({ where: { id: createdCustomerId } });
  }
  await prisma.$disconnect();
});

describe('Customer Management API', () => {
  describe('Authentication & Authorization', () => {
    it('returns 401 when accessing customers unauthenticated', async () => {
      const res = await request(app).get('/api/v1/customers');
      expect(res.status).toBe(401);
    });

    it('returns 422 when creating customer with invalid input', async () => {
      const res = await request(app)
        .post('/api/v1/customers')
        .set('Authorization', `Bearer ${companyAdminToken}`)
        .send({
          name: '', // empty name
          phone: '',
        });
      expect(res.status).toBe(422);
      expect(res.body.success).toBe(false);
    });
  });

  describe('Tenant Data Isolation & Listing', () => {
    it('Company Admin only sees their own organization customers', async () => {
      const res = await request(app)
        .get('/api/v1/customers')
        .set('Authorization', `Bearer ${companyAdminToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(Array.isArray(res.body.data.items)).toBe(true);
      const items = res.body.data.items as Array<{ customerNumber: string }>;
      expect(items.some((c) => c.customerNumber === 'CUST-PVT-001')).toBe(true);
      expect(items.some((c) => c.customerNumber === 'CUST-MUN-001')).toBe(false);
    });

    it('Municipal Admin only sees municipal organization customers', async () => {
      const res = await request(app)
        .get('/api/v1/customers')
        .set('Authorization', `Bearer ${municipalAdminToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      const items = res.body.data.items as Array<{ customerNumber: string }>;
      expect(items.some((c) => c.customerNumber === 'CUST-MUN-001')).toBe(true);
      expect(items.some((c) => c.customerNumber === 'CUST-PVT-001')).toBe(false);
    });

    it('Super Admin can list all customers across organizations', async () => {
      const res = await request(app)
        .get('/api/v1/customers')
        .set('Authorization', `Bearer ${superAdminToken}`);

      expect(res.status).toBe(200);
      expect(res.body.data.items.length).toBeGreaterThanOrEqual(2);
    });

    it('filters customers by type and search query', async () => {
      const res = await request(app)
        .get('/api/v1/customers?type=COMMERCIAL&search=Grand+View')
        .set('Authorization', `Bearer ${companyAdminToken}`);

      expect(res.status).toBe(200);
      expect(res.body.data.items.length).toBeGreaterThanOrEqual(1);
      expect(res.body.data.items[0].name).toContain('Grand View');
    });
  });

  describe('Customer Lifecycle (CRUD)', () => {
    it('creates a new customer with an initial address', async () => {
      const res = await request(app)
        .post('/api/v1/customers')
        .set('Authorization', `Bearer ${companyAdminToken}`)
        .send({
          name: 'Apex Manufacturing Ltd',
          customerNumber: 'CUST-IND-999',
          type: 'INDUSTRIAL',
          status: 'ACTIVE',
          contactPerson: 'Sarah Connor',
          email: 'sarah@apexmanufacturing.com',
          phone: '+254-700-999888',
          notes: 'Requires heavy duty scrap metal collection',
          address: {
            label: 'Plant 1 Main Gate',
            addressLine1: '45 Industrial Area Rd',
            isPrimary: true,
          },
        });

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data.customerNumber).toBe('CUST-IND-999');
      expect(res.body.data.type).toBe('INDUSTRIAL');
      expect(res.body.data.addresses.length).toBe(1);
      expect(res.body.data.addresses[0].label).toBe('Plant 1 Main Gate');

      createdCustomerId = res.body.data.id;
    });

    it('rejects duplicate customer number in the same organization', async () => {
      const res = await request(app)
        .post('/api/v1/customers')
        .set('Authorization', `Bearer ${companyAdminToken}`)
        .send({
          name: 'Apex Duplicate',
          customerNumber: 'CUST-IND-999',
          phone: '+254-700-111222',
        });

      expect(res.status).toBe(409);
      expect(res.body.success).toBe(false);
    });

    it('retrieves customer details by id', async () => {
      const res = await request(app)
        .get(`/api/v1/customers/${createdCustomerId}`)
        .set('Authorization', `Bearer ${companyAdminToken}`);

      expect(res.status).toBe(200);
      expect(res.body.data.id).toBe(createdCustomerId);
      expect(res.body.data.name).toBe('Apex Manufacturing Ltd');
      expect(res.body.data.addresses.length).toBe(1);
    });

    it('enforces tenant isolation: Municipal Admin cannot read Company customer', async () => {
      const res = await request(app)
        .get(`/api/v1/customers/${createdCustomerId}`)
        .set('Authorization', `Bearer ${municipalAdminToken}`);

      // Returns 404 to avoid leaking existence across tenants
      expect(res.status).toBe(404);
    });

    it('updates customer details', async () => {
      const res = await request(app)
        .patch(`/api/v1/customers/${createdCustomerId}`)
        .set('Authorization', `Bearer ${companyAdminToken}`)
        .send({
          contactPerson: 'Sarah Connor (Senior Ops Lead)',
          phone: '+254-700-999000',
        });

      expect(res.status).toBe(200);
      expect(res.body.data.contactPerson).toBe('Sarah Connor (Senior Ops Lead)');
      expect(res.body.data.phone).toBe('+254-700-999000');
    });

    it('enforces tenant isolation: Municipal Admin cannot update Company customer', async () => {
      const res = await request(app)
        .patch(`/api/v1/customers/${createdCustomerId}`)
        .set('Authorization', `Bearer ${municipalAdminToken}`)
        .send({ name: 'Hacked Name' });

      expect(res.status).toBe(404);
    });
  });

  describe('Customer Address Management', () => {
    it('adds a secondary address to the customer', async () => {
      const res = await request(app)
        .post(`/api/v1/customers/${createdCustomerId}/addresses`)
        .set('Authorization', `Bearer ${companyAdminToken}`)
        .send({
          label: 'Warehouse Loading Bay 4',
          addressLine1: 'Warehouse Yard B, Off Enterprise Rd',
          isPrimary: false,
        });

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data.label).toBe('Warehouse Loading Bay 4');
      expect(res.body.data.isPrimary).toBe(false);

      createdAddressId = res.body.data.id;
    });

    it('updates customer address and sets it to primary', async () => {
      const res = await request(app)
        .patch(`/api/v1/customers/${createdCustomerId}/addresses/${createdAddressId}`)
        .set('Authorization', `Bearer ${companyAdminToken}`)
        .send({
          label: 'Warehouse Primary Gate',
          isPrimary: true,
        });

      expect(res.status).toBe(200);
      expect(res.body.data.label).toBe('Warehouse Primary Gate');
      expect(res.body.data.isPrimary).toBe(true);

      // Verify previous primary address is no longer primary
      const custRes = await request(app)
        .get(`/api/v1/customers/${createdCustomerId}`)
        .set('Authorization', `Bearer ${companyAdminToken}`);

      const addresses = custRes.body.data.addresses as Array<{ id: string; isPrimary: boolean }>;
      const primaryCount = addresses.filter((a) => a.isPrimary).length;
      expect(primaryCount).toBe(1);
    });

    it('enforces tenant isolation: Municipal Admin cannot add address to Company customer', async () => {
      const res = await request(app)
        .post(`/api/v1/customers/${createdCustomerId}/addresses`)
        .set('Authorization', `Bearer ${municipalAdminToken}`)
        .send({
          label: 'Unauthorized Location',
          addressLine1: 'Nowhere',
        });

      expect(res.status).toBe(404);
    });

    it('deletes a customer address', async () => {
      const res = await request(app)
        .delete(`/api/v1/customers/${createdCustomerId}/addresses/${createdAddressId}`)
        .set('Authorization', `Bearer ${companyAdminToken}`);

      expect(res.status).toBe(200);
      expect(res.body.data.message).toBe('Address deleted successfully');
    });

    it('deletes customer', async () => {
      const res = await request(app)
        .delete(`/api/v1/customers/${createdCustomerId}`)
        .set('Authorization', `Bearer ${companyAdminToken}`);

      expect(res.status).toBe(200);
      expect(res.body.data.message).toBe('Customer deleted successfully');

      // Verify deletion
      const checkRes = await request(app)
        .get(`/api/v1/customers/${createdCustomerId}`)
        .set('Authorization', `Bearer ${companyAdminToken}`);

      expect(checkRes.status).toBe(404);
      createdCustomerId = '';
    });
  });
});
