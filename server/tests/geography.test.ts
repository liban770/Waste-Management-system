import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { prisma } from '../src/config/database.js';

const app = createApp();

let superAdminToken: string;
let municipalAdminToken: string;
let companyAdminToken: string;

let createdCityId: string;
let createdDistrictId: string;
let createdNeighborhoodId: string;
let createdServiceAreaId: string;
let createdLocationId: string;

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
  // Cleanup test artifacts
  if (createdLocationId) {
    await prisma.collectionLocation.deleteMany({ where: { id: createdLocationId } });
  }
  if (createdServiceAreaId) {
    await prisma.serviceArea.deleteMany({ where: { id: createdServiceAreaId } });
  }
  if (createdNeighborhoodId) {
    await prisma.neighborhood.deleteMany({ where: { id: createdNeighborhoodId } });
  }
  if (createdDistrictId) {
    await prisma.district.deleteMany({ where: { id: createdDistrictId } });
  }
  if (createdCityId) {
    await prisma.city.deleteMany({ where: { id: createdCityId } });
  }
  await prisma.$disconnect();
});

describe('Geographic & Location Management API', () => {
  describe('Geographic Hierarchy (Cities, Districts, Neighborhoods)', () => {
    it('requires authentication to list cities', async () => {
      const res = await request(app).get('/api/v1/geography/cities');
      expect(res.status).toBe(401);
    });

    it('lists cities with nested districts and neighborhoods', async () => {
      const res = await request(app)
        .get('/api/v1/geography/cities')
        .set('Authorization', `Bearer ${municipalAdminToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(Array.isArray(res.body.data)).toBe(true);
      expect(res.body.data.length).toBeGreaterThanOrEqual(1);

      const nairobi = res.body.data.find((c: { code: string }) => c.code === 'NBI');
      expect(nairobi).toBeDefined();
      expect(nairobi.districts.length).toBeGreaterThanOrEqual(1);
    });

    it('allows creating a city', async () => {
      const res = await request(app)
        .post('/api/v1/geography/cities')
        .set('Authorization', `Bearer ${municipalAdminToken}`)
        .send({
          name: 'Kisumu City',
          code: 'KSM',
          state: 'Kisumu County',
          country: 'Kenya',
        });

      expect(res.status).toBe(201);
      expect(res.body.data.name).toBe('Kisumu City');
      expect(res.body.data.code).toBe('KSM');
      createdCityId = res.body.data.id;
    });

    it('allows creating a district within a city', async () => {
      const res = await request(app)
        .post('/api/v1/geography/districts')
        .set('Authorization', `Bearer ${municipalAdminToken}`)
        .send({
          cityId: createdCityId,
          name: 'Milimani District',
          code: 'MLM',
        });

      expect(res.status).toBe(201);
      expect(res.body.data.name).toBe('Milimani District');
      createdDistrictId = res.body.data.id;
    });

    it('allows creating a neighborhood within a district', async () => {
      const res = await request(app)
        .post('/api/v1/geography/neighborhoods')
        .set('Authorization', `Bearer ${municipalAdminToken}`)
        .send({
          districtId: createdDistrictId,
          name: 'Milimani West Residential',
          code: 'MLM-WST',
          postalCode: '40100',
        });

      expect(res.status).toBe(201);
      expect(res.body.data.name).toBe('Milimani West Residential');
      createdNeighborhoodId = res.body.data.id;
    });
  });

  describe('Service Areas & Tenant Isolation', () => {
    it('lists service areas scoped to the caller organization', async () => {
      const res = await request(app)
        .get('/api/v1/geography/service-areas')
        .set('Authorization', `Bearer ${municipalAdminToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(Array.isArray(res.body.data)).toBe(true);
      expect(res.body.data.length).toBeGreaterThanOrEqual(1);

      // Verify all returned areas belong to the municipal organization
      for (const area of res.body.data) {
        expect(area.organization.name).toBe('Metro City Sanitation Board');
      }
    });

    it('allows Super Administrator to list service areas across organizations', async () => {
      const res = await request(app)
        .get('/api/v1/geography/service-areas')
        .set('Authorization', `Bearer ${superAdminToken}`);

      expect(res.status).toBe(200);
      expect(res.body.data.length).toBeGreaterThanOrEqual(2);
    });

    it('allows municipal admin to create an organization service area', async () => {
      const res = await request(app)
        .post('/api/v1/geography/service-areas')
        .set('Authorization', `Bearer ${municipalAdminToken}`)
        .send({
          name: 'Milimani Sanitation Sector 1',
          code: 'SA-MLM-01',
          neighborhoodId: createdNeighborhoodId,
          status: 'ACTIVE',
        });

      expect(res.status).toBe(201);
      expect(res.body.data.name).toBe('Milimani Sanitation Sector 1');
      expect(res.body.data.code).toBe('SA-MLM-01');
      createdServiceAreaId = res.body.data.id;
    });

    it('strictly isolates tenant data: another organization querying this service area gets 404', async () => {
      const res = await request(app)
        .get(`/api/v1/geography/service-areas/${createdServiceAreaId}`)
        .set('Authorization', `Bearer ${companyAdminToken}`);

      expect(res.status).toBe(404);
      expect(res.body.error.code).toBe('NOT_FOUND');
    });

    it('allows creator organization to update their service area', async () => {
      const res = await request(app)
        .patch(`/api/v1/geography/service-areas/${createdServiceAreaId}`)
        .set('Authorization', `Bearer ${municipalAdminToken}`)
        .send({ name: 'Milimani Sanitation Sector 1 (Expanded)' });

      expect(res.status).toBe(200);
      expect(res.body.data.name).toBe('Milimani Sanitation Sector 1 (Expanded)');
    });
  });

  describe('Collection Locations (GPS Coordinates & Types)', () => {
    it('allows municipal admin to create a collection location with coordinates', async () => {
      const res = await request(app)
        .post('/api/v1/geography/locations')
        .set('Authorization', `Bearer ${municipalAdminToken}`)
        .send({
          name: 'Milimani Health Center Bin Station',
          code: 'LOC-MLM-001',
          address: 'Hospital Road, Plot 4B',
          latitude: -0.10221,
          longitude: 34.75338,
          locationType: 'PUBLIC_DUMPSTER',
          status: 'ACTIVE',
          serviceAreaId: createdServiceAreaId,
        });

      expect(res.status).toBe(201);
      expect(res.body.data.name).toBe('Milimani Health Center Bin Station');
      expect(res.body.data.latitude).toBeCloseTo(-0.10221);
      expect(res.body.data.longitude).toBeCloseTo(34.75338);
      expect(res.body.data.locationType).toBe('PUBLIC_DUMPSTER');
      createdLocationId = res.body.data.id;
    });

    it('lists collection locations with GPS metadata', async () => {
      const res = await request(app)
        .get('/api/v1/geography/locations')
        .set('Authorization', `Bearer ${municipalAdminToken}`);

      expect(res.status).toBe(200);
      expect(Array.isArray(res.body.data)).toBe(true);
      expect(res.body.data.length).toBeGreaterThanOrEqual(1);
      const loc = res.body.data.find((l: { id: string }) => l.id === createdLocationId);
      expect(loc).toBeDefined();
      expect(loc).toHaveProperty('latitude');
      expect(loc).toHaveProperty('longitude');
      expect(loc).toHaveProperty('locationType');
    });

    it('strictly isolates tenant locations: other organization gets 404', async () => {
      const res = await request(app)
        .get(`/api/v1/geography/locations/${createdLocationId}`)
        .set('Authorization', `Bearer ${companyAdminToken}`);

      expect(res.status).toBe(404);
      expect(res.body.error.code).toBe('NOT_FOUND');
    });

    it('updates collection location status and coordinates', async () => {
      const res = await request(app)
        .patch(`/api/v1/geography/locations/${createdLocationId}`)
        .set('Authorization', `Bearer ${municipalAdminToken}`)
        .send({
          status: 'UNDER_MAINTENANCE',
          latitude: -0.10230,
        });

      expect(res.status).toBe(200);
      expect(res.body.data.status).toBe('UNDER_MAINTENANCE');
      expect(res.body.data.latitude).toBeCloseTo(-0.10230);
    });

    it('allows deleting a collection location', async () => {
      const res = await request(app)
        .delete(`/api/v1/geography/locations/${createdLocationId}`)
        .set('Authorization', `Bearer ${municipalAdminToken}`);

      expect(res.status).toBe(200);
      expect(res.body.data.message).toBe('Collection location deleted successfully');

      const check = await request(app)
        .get(`/api/v1/geography/locations/${createdLocationId}`)
        .set('Authorization', `Bearer ${municipalAdminToken}`);
      expect(check.status).toBe(404);
      createdLocationId = '';
    });
  });
});
