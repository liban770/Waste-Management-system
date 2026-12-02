import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { prisma } from '../src/config/database.js';

const app = createApp();

let superAdminToken: string;
let municipalAdminToken: string;
let companyAdminToken: string;

let pvtDriverId: string;
let pvtAvailableVehicleId: string;
let pvtTeamId: string;
let pvtRouteId: string;
let munMaintVehicleId: string;

const createdAssignmentIds: string[] = [];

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

  // Lookup seeded entities for testing
  const pvtEmps = await request(app)
    .get('/api/v1/employees')
    .set('Authorization', `Bearer ${companyAdminToken}`);
  pvtDriverId = (pvtEmps.body.data as Array<{ id: string; employeeNumber: string }>).find(
    (e) => e.employeeNumber === 'EMP-CF-001'
  )!.id;

  const pvtVehs = await request(app)
    .get('/api/v1/vehicles')
    .set('Authorization', `Bearer ${companyAdminToken}`);
  pvtAvailableVehicleId = (pvtVehs.body.data as Array<{ id: string; registrationNumber: string }>).find(
    (v) => v.registrationNumber === 'KDJ 889Q'
  )!.id;

  const pvtTeams = await request(app)
    .get('/api/v1/employees/teams')
    .set('Authorization', `Bearer ${companyAdminToken}`);
  pvtTeamId = pvtTeams.body.data[0].id;

  const pvtRoutes = await request(app)
    .get('/api/v1/routes')
    .set('Authorization', `Bearer ${companyAdminToken}`);
  pvtRouteId = pvtRoutes.body.data[0].id;

  const munVehs = await request(app)
    .get('/api/v1/vehicles')
    .set('Authorization', `Bearer ${municipalAdminToken}`);
  munMaintVehicleId = (munVehs.body.data as Array<{ id: string; registrationNumber: string }>).find(
    (v) => v.registrationNumber === 'GK-B 311M'
  )!.id;
});

afterAll(async () => {
  if (createdAssignmentIds.length > 0) {
    await prisma.operationalAssignment.deleteMany({ where: { id: { in: createdAssignmentIds } } });
  }
  await prisma.$disconnect();
});

describe('Operational Assignments & Dispatch API', () => {
  let assignmentId: string;

  describe('Authentication & Tenant Isolation', () => {
    it('returns 401 when unauthenticated', async () => {
      const res = await request(app).get('/api/v1/assignments');
      expect(res.status).toBe(401);
    });

    it('isolates assignments per organization', async () => {
      const pvtRes = await request(app)
        .get('/api/v1/assignments')
        .set('Authorization', `Bearer ${companyAdminToken}`);
      expect(pvtRes.status).toBe(200);
      const pvtCodes = (pvtRes.body.data as Array<{ assignmentCode: string }>).map((a) => a.assignmentCode);
      expect(pvtCodes).toContain('ASN-PVT-001');
      expect(pvtCodes).not.toContain('ASN-MUN-001');

      const saRes = await request(app)
        .get('/api/v1/assignments')
        .set('Authorization', `Bearer ${superAdminToken}`);
      const saCodes = (saRes.body.data as Array<{ assignmentCode: string }>).map((a) => a.assignmentCode);
      expect(saCodes).toContain('ASN-PVT-001');
      expect(saCodes).toContain('ASN-MUN-001');
    });
  });

  describe('Dispatch Conflict & Availability Guards', () => {
    it('blocks assigning an UNDER_MAINTENANCE vehicle (409 Conflict)', async () => {
      const res = await request(app)
        .post('/api/v1/assignments')
        .set('Authorization', `Bearer ${municipalAdminToken}`)
        .send({
          title: 'Blocked Maintenance Truck Dispatch',
          assignmentDate: '2026-12-05',
          startTime: '08:00',
          endTime: '12:00',
          vehicleId: munMaintVehicleId,
        });

      expect(res.status).toBe(409);
      expect(res.body.error.message).toContain('UNDER_MAINTENANCE');
    });

    it('blocks double-booking a driver on the same day with overlapping time window (409 Conflict)', async () => {
      // Seeded ASN-PVT-001 books pvtDriverId on 2026-12-02 from 08:30 to 11:30
      const res = await request(app)
        .post('/api/v1/assignments')
        .set('Authorization', `Bearer ${companyAdminToken}`)
        .send({
          title: 'Conflicting Morning Dispatch',
          assignmentDate: '2026-12-02',
          startTime: '10:00',
          endTime: '13:00',
          driverId: pvtDriverId,
        });

      expect(res.status).toBe(409);
      expect(res.body.error.message).toContain('Dispatch conflict');
    });

    it('creates a valid non-overlapping operational assignment', async () => {
      const res = await request(app)
        .post('/api/v1/assignments')
        .set('Authorization', `Bearer ${companyAdminToken}`)
        .send({
          assignmentCode: 'ASN-TEST-500',
          title: 'Afternoon Skip Swap Dispatch',
          assignmentDate: '2026-12-02',
          shiftType: 'AFTERNOON',
          startTime: '13:00',
          endTime: '16:30',
          teamId: pvtTeamId,
          driverId: pvtDriverId,
          vehicleId: pvtAvailableVehicleId,
          routeId: pvtRouteId,
        });

      expect(res.status).toBe(201);
      expect(res.body.data.status).toBe('SCHEDULED');
      expect(res.body.data.vehicle.registrationNumber).toBe('KDJ 889Q');
      assignmentId = res.body.data.id;
      createdAssignmentIds.push(assignmentId);
    });

    it('prevents cross-tenant access to assignment (returns 404)', async () => {
      const res = await request(app)
        .get(`/api/v1/assignments/${assignmentId}`)
        .set('Authorization', `Bearer ${municipalAdminToken}`);
      expect(res.status).toBe(404);
    });
  });

  describe('Dispatch Workflow & Vehicle Synchronization', () => {
    it('dispatches -> starts -> completes assignment and syncs vehicle status back to AVAILABLE', async () => {
      const dispRes = await request(app)
        .post(`/api/v1/assignments/${assignmentId}/dispatch`)
        .set('Authorization', `Bearer ${companyAdminToken}`)
        .send({ notes: 'Radio check complete' });
      expect(dispRes.status).toBe(200);
      expect(dispRes.body.data.status).toBe('DISPATCHED');

      const startRes = await request(app)
        .post(`/api/v1/assignments/${assignmentId}/start`)
        .set('Authorization', `Bearer ${companyAdminToken}`)
        .send({ notes: 'Departed depot' });
      expect(startRes.status).toBe(200);
      expect(startRes.body.data.status).toBe('IN_PROGRESS');

      // Vehicle should now be IN_SERVICE
      const vehInService = await request(app)
        .get(`/api/v1/vehicles/${pvtAvailableVehicleId}`)
        .set('Authorization', `Bearer ${companyAdminToken}`);
      expect(vehInService.body.data.status).toBe('IN_SERVICE');

      const compRes = await request(app)
        .post(`/api/v1/assignments/${assignmentId}/complete`)
        .set('Authorization', `Bearer ${companyAdminToken}`)
        .send({ notes: 'All skips collected and returned to yard' });
      expect(compRes.status).toBe(200);
      expect(compRes.body.data.status).toBe('COMPLETED');

      // Vehicle should automatically return to AVAILABLE
      const vehReleased = await request(app)
        .get(`/api/v1/vehicles/${pvtAvailableVehicleId}`)
        .set('Authorization', `Bearer ${companyAdminToken}`);
      expect(vehReleased.body.data.status).toBe('AVAILABLE');
    });

    it('deletes test assignment cleanly', async () => {
      const delRes = await request(app)
        .delete(`/api/v1/assignments/${assignmentId}`)
        .set('Authorization', `Bearer ${companyAdminToken}`);
      expect(delRes.status).toBe(200);
      createdAssignmentIds.length = 0;
    });
  });
});
