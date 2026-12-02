import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { prisma } from '../src/config/database.js';

const app = createApp();

let superAdminToken: string;
let municipalAdminToken: string;
let companyAdminToken: string;

let organicCategoryId: string;
const createdCollectionIds: string[] = [];
const createdWasteRecordIds: string[] = [];

beforeAll(async () => {
  const saRes = await request(app)
    .post('/api/v1/auth/login')
    .send({ email: 'superadmin@ecotrack.gov', password: 'Admin@EcoTrack2026!' });
  superAdminToken = saRes.body.data.accessToken;

  const maRes = await request(app)
    .post('/api/v1/auth/login')
    .send({ email: 'municipal.admin@metrocity.gov', password: 'Admin@EcoTrack2026!' });
  municipalAdminToken = maRes.body.data.accessToken;

  const caRes = await request(app)
    .post('/api/v1/auth/login')
    .send({ email: 'company.admin@cleanfuture.com', password: 'Admin@EcoTrack2026!' });
  companyAdminToken = caRes.body.data.accessToken;

  const catRes = await request(app)
    .get('/api/v1/waste/categories')
    .set('Authorization', `Bearer ${companyAdminToken}`);
  const cats = catRes.body.data as Array<{ id: string; code: string }>;
  organicCategoryId = cats.find((c) => c.code === 'ORGANIC')!.id;
});

afterAll(async () => {
  if (createdCollectionIds.length > 0) {
    await prisma.collectionRequest.deleteMany({ where: { id: { in: createdCollectionIds } } });
  }
  if (createdWasteRecordIds.length > 0) {
    await prisma.wasteRecord.deleteMany({ where: { id: { in: createdWasteRecordIds } } });
  }
  await prisma.$disconnect();
});

describe('Collection Management API', () => {
  describe('Authentication & Validation', () => {
    it('returns 401 when unauthenticated', async () => {
      const res = await request(app).get('/api/v1/collections');
      expect(res.status).toBe(401);
    });

    it('returns 422 on invalid collection request payload', async () => {
      const res = await request(app)
        .post('/api/v1/collections')
        .set('Authorization', `Bearer ${companyAdminToken}`)
        .send({ locationSummary: 'A' });
      expect(res.status).toBe(422);
    });
  });

  describe('Tenant Isolation & Listing', () => {
    it('Company Admin sees only company collection requests', async () => {
      const res = await request(app)
        .get('/api/v1/collections')
        .set('Authorization', `Bearer ${companyAdminToken}`);

      expect(res.status).toBe(200);
      const items = res.body.data.items as Array<{ requestNumber: string }>;
      expect(items.some((i) => i.requestNumber === 'COL-PVT-001')).toBe(true);
      expect(items.some((i) => i.requestNumber === 'COL-MUN-001')).toBe(false);
    });

    it('Municipal Admin sees only municipal collection requests', async () => {
      const res = await request(app)
        .get('/api/v1/collections')
        .set('Authorization', `Bearer ${municipalAdminToken}`);

      expect(res.status).toBe(200);
      const items = res.body.data.items as Array<{ requestNumber: string }>;
      expect(items.some((i) => i.requestNumber === 'COL-MUN-001')).toBe(true);
      expect(items.some((i) => i.requestNumber === 'COL-PVT-001')).toBe(false);
    });

    it('Super Admin sees collections across all organizations', async () => {
      const res = await request(app)
        .get('/api/v1/collections')
        .set('Authorization', `Bearer ${superAdminToken}`);

      expect(res.status).toBe(200);
      const items = res.body.data.items as Array<{ requestNumber: string }>;
      expect(items.some((i) => i.requestNumber === 'COL-MUN-001')).toBe(true);
      expect(items.some((i) => i.requestNumber === 'COL-PVT-001')).toBe(true);
    });

    it('returns accurate collection summary statistics', async () => {
      const res = await request(app)
        .get('/api/v1/collections/summary')
        .set('Authorization', `Bearer ${companyAdminToken}`);

      expect(res.status).toBe(200);
      expect(res.body.data.totalRequests).toBeGreaterThanOrEqual(2);
      expect(res.body.data.byStatus.COMPLETED).toBeGreaterThanOrEqual(1);
    });
  });

  describe('End-to-End Collection Workflow State Machine', () => {
    let workflowId: string;

    it('1. creates a new collection request in PENDING status', async () => {
      const res = await request(app)
        .post('/api/v1/collections')
        .set('Authorization', `Bearer ${companyAdminToken}`)
        .send({
          requestNumber: 'COL-WF-1001',
          requestType: 'CUSTOMER_REQUEST',
          priority: 'HIGH',
          wasteCategoryId: organicCategoryId,
          locationSummary: 'Riverside Hotel Kitchen Loading Bay',
          estimatedQuantity: 1.4,
          estimatedUnit: 'TONNE',
          notes: 'Daily organic compostables pickup',
        });

      expect(res.status).toBe(201);
      expect(res.body.data.status).toBe('PENDING');
      expect(res.body.data.requestNumber).toBe('COL-WF-1001');
      workflowId = res.body.data.id;
      createdCollectionIds.push(workflowId);
    });

    it('enforces tenant isolation: Municipal Admin cannot view or approve Company request', async () => {
      const getRes = await request(app)
        .get(`/api/v1/collections/${workflowId}`)
        .set('Authorization', `Bearer ${municipalAdminToken}`);
      expect(getRes.status).toBe(404);

      const appRes = await request(app)
        .post(`/api/v1/collections/${workflowId}/approve`)
        .set('Authorization', `Bearer ${municipalAdminToken}`)
        .send({});
      expect(appRes.status).toBe(404);
    });

    it('rejects out-of-order transition (cannot schedule a PENDING request)', async () => {
      const res = await request(app)
        .post(`/api/v1/collections/${workflowId}/schedule`)
        .set('Authorization', `Bearer ${companyAdminToken}`)
        .send({ scheduledDate: '2026-12-03T08:00:00.000Z' });

      expect(res.status).toBe(409);
    });

    it('2. approves the collection request (PENDING -> APPROVED)', async () => {
      const res = await request(app)
        .post(`/api/v1/collections/${workflowId}/approve`)
        .set('Authorization', `Bearer ${companyAdminToken}`)
        .send({ notes: 'Approved for next morning dispatch' });

      expect(res.status).toBe(200);
      expect(res.body.data.status).toBe('APPROVED');
      expect(res.body.data.approvedAt).toBeTruthy();
    });

    it('3. schedules the collection (APPROVED -> SCHEDULED)', async () => {
      const res = await request(app)
        .post(`/api/v1/collections/${workflowId}/schedule`)
        .set('Authorization', `Bearer ${companyAdminToken}`)
        .send({
          scheduledDate: '2026-12-03',
          scheduledTimeSlot: '07:00 - 09:30',
        });

      expect(res.status).toBe(200);
      expect(res.body.data.status).toBe('SCHEDULED');
      expect(res.body.data.scheduledTimeSlot).toBe('07:00 - 09:30');
    });

    it('4. assigns team, driver, and vehicle (SCHEDULED -> ASSIGNED)', async () => {
      const res = await request(app)
        .post(`/api/v1/collections/${workflowId}/assign`)
        .set('Authorization', `Bearer ${companyAdminToken}`)
        .send({
          assignedTeamName: 'Organics Express Team 2',
          assignedDriverName: 'Peter Njoroge',
          assignedVehiclePlate: 'KDM 501A',
        });

      expect(res.status).toBe(200);
      expect(res.body.data.status).toBe('ASSIGNED');
      expect(res.body.data.assignedTeamName).toBe('Organics Express Team 2');
      expect(res.body.data.assignedVehiclePlate).toBe('KDM 501A');
    });

    it('5. starts collection (ASSIGNED -> IN_PROGRESS)', async () => {
      const res = await request(app)
        .post(`/api/v1/collections/${workflowId}/start`)
        .set('Authorization', `Bearer ${companyAdminToken}`)
        .send({ notes: 'Driver arrived on site' });

      expect(res.status).toBe(200);
      expect(res.body.data.status).toBe('IN_PROGRESS');
      expect(res.body.data.startedAt).toBeTruthy();
    });

    it('6. completes collection with weight & auto-creates linked WasteRecord', async () => {
      const res = await request(app)
        .post(`/api/v1/collections/${workflowId}/complete`)
        .set('Authorization', `Bearer ${companyAdminToken}`)
        .send({
          actualQuantity: 1.5,
          actualUnit: 'TONNE',
          completionNotes: 'Clean organic load weighed at compost depot',
          recordWaste: true,
          disposalMethod: 'COMPOSTING',
          disposalFacility: 'GreenSoil Composting Center',
        });

      expect(res.status).toBe(200);
      expect(res.body.data.status).toBe('COMPLETED');
      expect(res.body.data.actualQuantity).toBe(1.5);
      expect(res.body.data.actualUnit).toBe('TONNE');
      expect(res.body.data.actualQuantityKg).toBe(1500);
      expect(res.body.data.wasteRecord).toBeTruthy();
      expect(res.body.data.wasteRecord.recordNumber).toBe('WR-COL-WF-1001');
      expect(res.body.data.wasteRecord.quantityKg).toBe(1500);

      createdWasteRecordIds.push(res.body.data.wasteRecord.id);
    });

    it('records complete immutable status history timeline', async () => {
      const res = await request(app)
        .get(`/api/v1/collections/${workflowId}`)
        .set('Authorization', `Bearer ${companyAdminToken}`);

      expect(res.status).toBe(200);
      const history = res.body.data.history as Array<{ toStatus: string }>;
      expect(history.map((h) => h.toStatus)).toEqual([
        'PENDING',
        'APPROVED',
        'SCHEDULED',
        'ASSIGNED',
        'IN_PROGRESS',
        'COMPLETED',
      ]);
    });

    it('prevents editing or cancelling a COMPLETED collection', async () => {
      const patchRes = await request(app)
        .patch(`/api/v1/collections/${workflowId}`)
        .set('Authorization', `Bearer ${companyAdminToken}`)
        .send({ priority: 'LOW' });
      expect(patchRes.status).toBe(409);

      const cancelRes = await request(app)
        .post(`/api/v1/collections/${workflowId}/cancel`)
        .set('Authorization', `Bearer ${companyAdminToken}`)
        .send({ reason: 'Too late to cancel' });
      expect(cancelRes.status).toBe(409);
    });
  });

  describe('Cancellation & Failed Collection Flows', () => {
    it('cancels a PENDING collection request with a reason', async () => {
      const createRes = await request(app)
        .post('/api/v1/collections')
        .set('Authorization', `Bearer ${companyAdminToken}`)
        .send({
          requestNumber: 'COL-CAN-1002',
          wasteCategoryId: organicCategoryId,
          locationSummary: 'Cancelled Site Plaza',
        });
      const id = createRes.body.data.id;
      createdCollectionIds.push(id);

      const cancelRes = await request(app)
        .post(`/api/v1/collections/${id}/cancel`)
        .set('Authorization', `Bearer ${companyAdminToken}`)
        .send({ reason: 'Customer rescheduled pickup for next week' });

      expect(cancelRes.status).toBe(200);
      expect(cancelRes.body.data.status).toBe('CANCELLED');
      expect(cancelRes.body.data.cancellationReason).toBe('Customer rescheduled pickup for next week');
    });

    it('marks an ASSIGNED collection as FAILED with failure reason', async () => {
      const createRes = await request(app)
        .post('/api/v1/collections')
        .set('Authorization', `Bearer ${companyAdminToken}`)
        .send({
          requestNumber: 'COL-FAIL-1003',
          wasteCategoryId: organicCategoryId,
          locationSummary: 'Locked Gate Depot',
        });
      const id = createRes.body.data.id;
      createdCollectionIds.push(id);

      await request(app)
        .post(`/api/v1/collections/${id}/approve`)
        .set('Authorization', `Bearer ${companyAdminToken}`)
        .send({});
      await request(app)
        .post(`/api/v1/collections/${id}/schedule`)
        .set('Authorization', `Bearer ${companyAdminToken}`)
        .send({ scheduledDate: '2026-12-04' });
      await request(app)
        .post(`/api/v1/collections/${id}/assign`)
        .set('Authorization', `Bearer ${companyAdminToken}`)
        .send({ assignedTeamName: 'Crew Gamma' });

      const failRes = await request(app)
        .post(`/api/v1/collections/${id}/fail`)
        .set('Authorization', `Bearer ${companyAdminToken}`)
        .send({ reason: 'Access gate locked; security contact unreachable' });

      expect(failRes.status).toBe(200);
      expect(failRes.body.data.status).toBe('FAILED');
      expect(failRes.body.data.failureReason).toBe('Access gate locked; security contact unreachable');
    });
  });
});
