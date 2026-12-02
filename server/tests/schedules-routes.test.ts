import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { prisma } from '../src/config/database.js';

const app = createApp();

let superAdminToken: string;
let municipalAdminToken: string;
let companyAdminToken: string;

const createdRouteIds: string[] = [];
const createdScheduleIds: string[] = [];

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
  if (createdScheduleIds.length > 0) {
    await prisma.collectionSchedule.deleteMany({ where: { id: { in: createdScheduleIds } } });
  }
  if (createdRouteIds.length > 0) {
    await prisma.collectionRoute.deleteMany({ where: { id: { in: createdRouteIds } } });
  }
  await prisma.$disconnect();
});

describe('Schedule & Route Management API', () => {
  describe('Route Management & Execution Tracking', () => {
    let routeId: string;
    let stopId: string;
    let runId: string;

    it('requires authentication to list routes', async () => {
      const res = await request(app).get('/api/v1/routes');
      expect(res.status).toBe(401);
    });

    it('isolates routes by organization', async () => {
      const pvtRes = await request(app)
        .get('/api/v1/routes')
        .set('Authorization', `Bearer ${companyAdminToken}`);
      expect(pvtRes.status).toBe(200);
      const pvtCodes = (pvtRes.body.data as Array<{ code: string }>).map((r) => r.code);
      expect(pvtCodes).toContain('RT-PVT-WST01');
      expect(pvtCodes).not.toContain('RT-MUN-CBD01');

      const saRes = await request(app)
        .get('/api/v1/routes')
        .set('Authorization', `Bearer ${superAdminToken}`);
      const saCodes = (saRes.body.data as Array<{ code: string }>).map((r) => r.code);
      expect(saCodes).toContain('RT-PVT-WST01');
      expect(saCodes).toContain('RT-MUN-CBD01');
    });

    it('creates a collection route with initial ordered stops', async () => {
      const res = await request(app)
        .post('/api/v1/routes')
        .set('Authorization', `Bearer ${companyAdminToken}`)
        .send({
          code: 'RT-TEST-901',
          name: 'Kilimani Commercial Loop',
          startLocation: 'Industrial Yard B',
          endLocation: 'South Recycling Depot',
          assignedTeamName: 'Team Delta',
          assignedDriverName: 'Samuel Mutua',
          assignedVehiclePlate: 'KDL 901Z',
          estimatedDistanceKm: 16.5,
          estimatedDurationMin: 120,
          stops: [
            { name: 'Yaya Tower Dock', address: 'Argwings Kodhek Rd', estimatedArrivalMin: 15 },
            { name: 'Kilimani Business Park', address: 'Lenana Rd', estimatedArrivalMin: 45 },
          ],
        });

      expect(res.status).toBe(201);
      expect(res.body.data.code).toBe('RT-TEST-901');
      expect(res.body.data.stops.length).toBe(2);
      expect(res.body.data.stops[0].stopOrder).toBe(1);
      expect(res.body.data.stops[1].stopOrder).toBe(2);

      routeId = res.body.data.id;
      createdRouteIds.push(routeId);
    });

    it('prevents cross-tenant access to routes (returns 404)', async () => {
      const res = await request(app)
        .get(`/api/v1/routes/${routeId}`)
        .set('Authorization', `Bearer ${municipalAdminToken}`);
      expect(res.status).toBe(404);
    });

    it('adds and removes an ordered collection stop on the route', async () => {
      const addRes = await request(app)
        .post(`/api/v1/routes/${routeId}/stops`)
        .set('Authorization', `Bearer ${companyAdminToken}`)
        .send({
          name: 'Valley Arcade Strip',
          address: 'Gitanga Road',
          estimatedArrivalMin: 80,
        });

      expect(addRes.status).toBe(201);
      expect(addRes.body.data.stopOrder).toBe(3);
      stopId = addRes.body.data.id;

      const delRes = await request(app)
        .delete(`/api/v1/routes/${routeId}/stops/${stopId}`)
        .set('Authorization', `Bearer ${companyAdminToken}`);
      expect(delRes.status).toBe(200);
    });

    it('starts a route run and completes it with actual distance and duration', async () => {
      const startRes = await request(app)
        .post(`/api/v1/routes/${routeId}/runs`)
        .set('Authorization', `Bearer ${companyAdminToken}`)
        .send({
          status: 'IN_PROGRESS',
          notes: 'Departed yard on time',
        });

      expect(startRes.status).toBe(201);
      expect(startRes.body.data.status).toBe('IN_PROGRESS');
      expect(startRes.body.data.totalStops).toBe(2);
      runId = startRes.body.data.id;

      const completeRes = await request(app)
        .patch(`/api/v1/routes/${routeId}/runs/${runId}`)
        .set('Authorization', `Bearer ${companyAdminToken}`)
        .send({
          status: 'COMPLETED',
          stopsCompleted: 2,
          actualDistanceKm: 17.2,
          actualDurationMin: 112,
          notes: 'All stops serviced cleanly',
        });

      expect(completeRes.status).toBe(200);
      expect(completeRes.body.data.status).toBe('COMPLETED');
      expect(completeRes.body.data.completedAt).toBeTruthy();

      // Verify route status returned to ACTIVE after completion
      const checkRoute = await request(app)
        .get(`/api/v1/routes/${routeId}`)
        .set('Authorization', `Bearer ${companyAdminToken}`);
      expect(checkRoute.body.data.status).toBe('ACTIVE');
    });
  });

  describe('Schedule Management, Conflict Prevention & Calendar', () => {
    it('rejects schedule where endTime is before or equal to startTime (422)', async () => {
      const res = await request(app)
        .post('/api/v1/schedules')
        .set('Authorization', `Bearer ${companyAdminToken}`)
        .send({
          title: 'Invalid Time Schedule',
          frequency: 'WEEKLY',
          daysOfWeek: [1, 3],
          startTime: '12:00',
          endTime: '10:00',
        });

      expect(res.status).toBe(422);
    });

    it('blocks conflicting vehicle assignment on overlapping day & time with 409 Conflict', async () => {
      // Seeded SCH-PVT-001 uses vehicle KDD 412T on Mon/Wed/Fri [1,3,5] from 08:30 to 11:30
      const res = await request(app)
        .post('/api/v1/schedules')
        .set('Authorization', `Bearer ${companyAdminToken}`)
        .send({
          scheduleCode: 'SCH-CONFLICT-VEH',
          title: 'Overlapping Vehicle Assignment',
          frequency: 'WEEKLY',
          daysOfWeek: [1, 4], // Monday overlaps!
          startTime: '10:00', // 10:00-12:00 overlaps 08:30-11:30!
          endTime: '12:00',
          assignedVehiclePlate: 'KDD 412T',
        });

      expect(res.status).toBe(409);
      expect(res.body.error.message).toContain('Scheduling conflict');
      expect(res.body.error.message).toContain('KDD 412T');
    });

    it('blocks conflicting driver assignment on overlapping day & time with 409 Conflict', async () => {
      // Seeded SCH-PVT-001 uses driver Daniel Ochieng on Mon/Wed/Fri [1,3,5] 08:30-11:30
      const res = await request(app)
        .post('/api/v1/schedules')
        .set('Authorization', `Bearer ${companyAdminToken}`)
        .send({
          scheduleCode: 'SCH-CONFLICT-DRV',
          title: 'Overlapping Driver Assignment',
          frequency: 'DAILY',
          daysOfWeek: [1, 2, 3, 4, 5],
          startTime: '08:00',
          endTime: '09:30',
          assignedDriverName: 'Daniel Ochieng',
        });

      expect(res.status).toBe(409);
      expect(res.body.error.message).toContain('Driver Daniel Ochieng');
    });

    it('allows same vehicle & driver on a non-overlapping afternoon slot', async () => {
      const res = await request(app)
        .post('/api/v1/schedules')
        .set('Authorization', `Bearer ${companyAdminToken}`)
        .send({
          scheduleCode: 'SCH-TEST-PM01',
          title: 'Afternoon Commercial Sweep',
          frequency: 'WEEKLY',
          targetType: 'CUSTOMER',
          daysOfWeek: [1, 3, 5],
          startTime: '14:00',
          endTime: '16:30',
          assignedTeamName: 'Commercial Crew Alpha',
          assignedDriverName: 'Daniel Ochieng',
          assignedVehiclePlate: 'KDD 412T',
        });

      expect(res.status).toBe(201);
      expect(res.body.data.scheduleCode).toBe('SCH-TEST-PM01');
      createdScheduleIds.push(res.body.data.id);

      // Verify tenant isolation: Municipal Admin cannot view or update Company schedule
      const isoRes = await request(app)
        .get(`/api/v1/schedules/${res.body.data.id}`)
        .set('Authorization', `Bearer ${municipalAdminToken}`);
      expect(isoRes.status).toBe(404);
    });

    it('generates a 7-day recurring schedule calendar', async () => {
      const res = await request(app)
        .get('/api/v1/schedules/calendar?startDate=2026-12-01&days=7')
        .set('Authorization', `Bearer ${companyAdminToken}`);

      expect(res.status).toBe(200);
      expect(res.body.data.length).toBe(7);
      const totalEvents = (res.body.data as Array<{ events: unknown[] }>).reduce(
        (acc, day) => acc + day.events.length,
        0
      );
      expect(totalEvents).toBeGreaterThanOrEqual(3);
    });
  });
});
