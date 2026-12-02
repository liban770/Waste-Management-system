import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { prisma } from '../src/config/database.js';

const app = createApp();

let superAdminToken: string;
let municipalAdminToken: string;
let companyAdminToken: string;

let systemOrganicCategoryId: string;
let createdCategoryId: string;
let createdTypeId: string;
let createdRecordId: string;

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
});

afterAll(async () => {
  if (createdRecordId) {
    await prisma.wasteRecord.deleteMany({ where: { id: createdRecordId } });
  }
  if (createdTypeId) {
    await prisma.wasteType.deleteMany({ where: { id: createdTypeId } });
  }
  if (createdCategoryId) {
    await prisma.wasteCategory.deleteMany({ where: { id: createdCategoryId } });
  }
  await prisma.$disconnect();
});

describe('Waste Management API', () => {
  describe('Authentication & Validation', () => {
    it('returns 401 when accessing waste categories unauthenticated', async () => {
      const res = await request(app).get('/api/v1/waste/categories');
      expect(res.status).toBe(401);
    });

    it('rejects non-positive waste quantity with 422', async () => {
      const catRes = await request(app)
        .get('/api/v1/waste/categories')
        .set('Authorization', `Bearer ${companyAdminToken}`);
      const firstCatId = catRes.body.data[0].id;

      const res = await request(app)
        .post('/api/v1/waste/records')
        .set('Authorization', `Bearer ${companyAdminToken}`)
        .send({
          wasteCategoryId: firstCatId,
          quantity: -5,
          unit: 'KG',
          collectionDate: '2026-12-01T10:00:00.000Z',
        });

      expect(res.status).toBe(422);
      expect(res.body.success).toBe(false);
    });
  });

  describe('Waste Categories & Types', () => {
    it('lists all 9 seeded system waste categories', async () => {
      const res = await request(app)
        .get('/api/v1/waste/categories')
        .set('Authorization', `Bearer ${companyAdminToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      const categories = res.body.data as Array<{ id: string; code: string; isSystem: boolean }>;
      expect(categories.length).toBeGreaterThanOrEqual(9);
      const organic = categories.find((c) => c.code === 'ORGANIC');
      expect(organic).toBeDefined();
      expect(organic?.isSystem).toBe(true);
      systemOrganicCategoryId = organic!.id;
    });

    it('prevents organization admin from deleting a system waste category', async () => {
      const res = await request(app)
        .delete(`/api/v1/waste/categories/${systemOrganicCategoryId}`)
        .set('Authorization', `Bearer ${companyAdminToken}`);

      expect(res.status).toBe(403);
    });

    it('allows Company Admin to create a custom waste category', async () => {
      const res = await request(app)
        .post('/api/v1/waste/categories')
        .set('Authorization', `Bearer ${companyAdminToken}`)
        .send({
          name: 'Textile & Fabric Scraps',
          code: 'TEXTILE-TEST',
          description: 'Industrial garment offcuts and textile recycling stream',
          colorHex: '#ec4899',
          isHazardous: false,
          isRecyclable: true,
        });

      expect(res.status).toBe(201);
      expect(res.body.data.code).toBe('TEXTILE-TEST');
      expect(res.body.data.isSystem).toBe(false);
      createdCategoryId = res.body.data.id;
    });

    it('enforces tenant isolation on custom waste categories', async () => {
      // Municipal Admin should not see or update Company Admin's custom category
      const updateRes = await request(app)
        .patch(`/api/v1/waste/categories/${createdCategoryId}`)
        .set('Authorization', `Bearer ${municipalAdminToken}`)
        .send({ name: 'Hijacked Category' });

      expect(updateRes.status).toBe(404);
    });

    it('creates a custom waste type under the custom category', async () => {
      const res = await request(app)
        .post('/api/v1/waste/types')
        .set('Authorization', `Bearer ${companyAdminToken}`)
        .send({
          categoryId: createdCategoryId,
          name: 'Cotton Mill Offcuts',
          code: 'TXT-COTTON',
          hazardLevel: 'NON_HAZARDOUS',
          handlingInstructions: 'Keep dry in woven sacks for fiber recovery.',
          defaultUnit: 'KG',
        });

      expect(res.status).toBe(201);
      expect(res.body.data.code).toBe('TXT-COTTON');
      expect(res.body.data.category.id).toBe(createdCategoryId);
      createdTypeId = res.body.data.id;
    });

    it('lists waste types filtered by categoryId', async () => {
      const res = await request(app)
        .get(`/api/v1/waste/types?categoryId=${createdCategoryId}`)
        .set('Authorization', `Bearer ${companyAdminToken}`);

      expect(res.status).toBe(200);
      expect(res.body.data.length).toBe(1);
      expect(res.body.data[0].code).toBe('TXT-COTTON');
    });
  });

  describe('Waste Quantity Recording, Mass Unit Conversion & Disposal', () => {
    it('records waste in TONNE and normalizes quantityKg accurately', async () => {
      const res = await request(app)
        .post('/api/v1/waste/records')
        .set('Authorization', `Bearer ${companyAdminToken}`)
        .send({
          recordNumber: 'WR-TEST-999',
          wasteCategoryId: createdCategoryId,
          wasteTypeId: createdTypeId,
          quantity: 1.75,
          unit: 'TONNE',
          collectionDate: '2026-12-01T08:00:00.000Z',
          locationName: 'Industrial Park Textile Hub',
          disposalMethod: 'PENDING',
          notes: 'Baled textile load awaiting recycler pickup',
        });

      expect(res.status).toBe(201);
      expect(res.body.data.recordNumber).toBe('WR-TEST-999');
      expect(res.body.data.quantity).toBe(1.75);
      expect(res.body.data.unit).toBe('TONNE');
      expect(res.body.data.quantityKg).toBe(1750);
      expect(res.body.data.disposalMethod).toBe('PENDING');
      expect(res.body.data.disposedAt).toBeNull();
      createdRecordId = res.body.data.id;
    });

    it('prevents deleting a waste category that is referenced by waste records', async () => {
      const res = await request(app)
        .delete(`/api/v1/waste/categories/${createdCategoryId}`)
        .set('Authorization', `Bearer ${companyAdminToken}`);

      expect(res.status).toBe(409);
    });

    it('enforces tenant isolation on waste records (list & detail & update)', async () => {
      const listRes = await request(app)
        .get('/api/v1/waste/records')
        .set('Authorization', `Bearer ${municipalAdminToken}`);

      expect(listRes.status).toBe(200);
      const items = listRes.body.data.items as Array<{ recordNumber: string }>;
      expect(items.some((r) => r.recordNumber === 'WR-MUN-001')).toBe(true);
      expect(items.some((r) => r.recordNumber === 'WR-TEST-999')).toBe(false);

      const detailRes = await request(app)
        .get(`/api/v1/waste/records/${createdRecordId}`)
        .set('Authorization', `Bearer ${municipalAdminToken}`);
      expect(detailRes.status).toBe(404);

      const patchRes = await request(app)
        .patch(`/api/v1/waste/records/${createdRecordId}`)
        .set('Authorization', `Bearer ${municipalAdminToken}`)
        .send({ disposalMethod: 'LANDFILL' });
      expect(patchRes.status).toBe(404);
    });

    it('updates waste record disposal details and recomputes mass on unit change', async () => {
      const res = await request(app)
        .patch(`/api/v1/waste/records/${createdRecordId}`)
        .set('Authorization', `Bearer ${companyAdminToken}`)
        .send({
          quantity: 1800,
          unit: 'KG',
          disposalMethod: 'RECYCLING',
          disposalFacility: 'EcoFiber Recycling Plant',
          disposalNotes: 'Verified weight at weighbridge',
        });

      expect(res.status).toBe(200);
      expect(res.body.data.quantity).toBe(1800);
      expect(res.body.data.unit).toBe('KG');
      expect(res.body.data.quantityKg).toBe(1800);
      expect(res.body.data.disposalMethod).toBe('RECYCLING');
      expect(res.body.data.disposalFacility).toBe('EcoFiber Recycling Plant');
      expect(res.body.data.disposedAt).toBeTruthy();
    });

    it('Super Admin can view waste records across all organizations', async () => {
      const res = await request(app)
        .get('/api/v1/waste/records')
        .set('Authorization', `Bearer ${superAdminToken}`);

      expect(res.status).toBe(200);
      const items = res.body.data.items as Array<{ recordNumber: string }>;
      expect(items.some((r) => r.recordNumber === 'WR-MUN-001')).toBe(true);
      expect(items.some((r) => r.recordNumber === 'WR-PVT-001')).toBe(true);
    });
  });

  describe('Waste Reports Summary', () => {
    it('computes accurate tenant-scoped waste report totals and breakdowns', async () => {
      const res = await request(app)
        .get('/api/v1/waste/reports/summary')
        .set('Authorization', `Bearer ${companyAdminToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      const data = res.body.data;

      // Company seeded records: 850 KG (RECYCLING) + 420 KG (PENDING) + our 1800 KG (RECYCLING) = 3070 KG
      expect(data.totals.totalRecords).toBeGreaterThanOrEqual(3);
      expect(data.totals.totalQuantityKg).toBeGreaterThanOrEqual(3070);
      expect(data.totals.totalQuantityTonnes).toBeCloseTo(data.totals.totalQuantityKg / 1000, 2);
      expect(data.totals.diversionRatePercent).toBeGreaterThan(0);
      expect(Array.isArray(data.byCategory)).toBe(true);
      expect(Array.isArray(data.byDisposalMethod)).toBe(true);
      expect(Array.isArray(data.byLocation)).toBe(true);
    });
  });

  describe('Cleanup Lifecycle', () => {
    it('deletes waste record, custom waste type, and custom waste category cleanly', async () => {
      const delRec = await request(app)
        .delete(`/api/v1/waste/records/${createdRecordId}`)
        .set('Authorization', `Bearer ${companyAdminToken}`);
      expect(delRec.status).toBe(200);
      createdRecordId = '';

      const delType = await request(app)
        .delete(`/api/v1/waste/types/${createdTypeId}`)
        .set('Authorization', `Bearer ${companyAdminToken}`);
      expect(delType.status).toBe(200);
      createdTypeId = '';

      const delCat = await request(app)
        .delete(`/api/v1/waste/categories/${createdCategoryId}`)
        .set('Authorization', `Bearer ${companyAdminToken}`);
      expect(delCat.status).toBe(200);
      createdCategoryId = '';
    });
  });
});
