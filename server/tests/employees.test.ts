import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { prisma } from '../src/config/database.js';

const app = createApp();

let superAdminToken: string;
let municipalAdminToken: string;
let companyAdminToken: string;

const createdEmployeeIds: string[] = [];
const createdTeamIds: string[] = [];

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
  if (createdTeamIds.length > 0) {
    await prisma.collectionTeam.deleteMany({ where: { id: { in: createdTeamIds } } });
  }
  if (createdEmployeeIds.length > 0) {
    await prisma.employee.deleteMany({ where: { id: { in: createdEmployeeIds } } });
  }
  await prisma.$disconnect();
});

describe('Employee & Collection Team Management API', () => {
  let empId: string;
  let suspendedEmpId: string;
  let teamId: string;

  describe('Authentication & Tenant Isolation', () => {
    it('returns 401 when unauthenticated', async () => {
      const res = await request(app).get('/api/v1/employees');
      expect(res.status).toBe(401);
    });

    it('isolates workforce directory by organization', async () => {
      const pvtRes = await request(app)
        .get('/api/v1/employees')
        .set('Authorization', `Bearer ${companyAdminToken}`);
      expect(pvtRes.status).toBe(200);
      const pvtNumbers = (pvtRes.body.data as Array<{ employeeNumber: string }>).map(
        (e) => e.employeeNumber
      );
      expect(pvtNumbers).toContain('EMP-CF-001');
      expect(pvtNumbers).not.toContain('EMP-MUN-001');

      const saRes = await request(app)
        .get('/api/v1/employees')
        .set('Authorization', `Bearer ${superAdminToken}`);
      const saNumbers = (saRes.body.data as Array<{ employeeNumber: string }>).map(
        (e) => e.employeeNumber
      );
      expect(saNumbers).toContain('EMP-CF-001');
      expect(saNumbers).toContain('EMP-MUN-001');
    });

    it('returns accurate workforce summary metrics', async () => {
      const res = await request(app)
        .get('/api/v1/employees/summary')
        .set('Authorization', `Bearer ${companyAdminToken}`);

      expect(res.status).toBe(200);
      expect(res.body.data.totalEmployees).toBeGreaterThanOrEqual(2);
      expect(res.body.data.driversCount).toBeGreaterThanOrEqual(1);
      expect(res.body.data.activeTeamsCount).toBeGreaterThanOrEqual(1);
    });
  });

  describe('Employee Lifecycle & License Tracking', () => {
    it('registers a driver with commercial license details', async () => {
      const res = await request(app)
        .post('/api/v1/employees')
        .set('Authorization', `Bearer ${companyAdminToken}`)
        .send({
          employeeNumber: 'EMP-TEST-901',
          firstName: 'Kelvin',
          lastName: 'Otieno',
          email: 'k.otieno@cleanfuture.com',
          phone: '+254-712-900100',
          department: 'FLEET_LOGISTICS',
          position: 'DRIVER',
          shiftType: 'AFTERNOON',
          licenseNumber: 'DL-KE-554001',
          licenseClass: 'Class CE',
          licenseExpiry: '2026-12-20', // Within 60 days -> counted as expiring!
        });

      expect(res.status).toBe(201);
      expect(res.body.data.employeeNumber).toBe('EMP-TEST-901');
      expect(res.body.data.licenseNumber).toBe('DL-KE-554001');
      empId = res.body.data.id;
      createdEmployeeIds.push(empId);
    });

    it('detects expiring driver license in workforce summary', async () => {
      const res = await request(app)
        .get('/api/v1/employees/summary')
        .set('Authorization', `Bearer ${companyAdminToken}`);
      expect(res.body.data.expiringLicensesCount).toBeGreaterThanOrEqual(1);
    });

    it('enforces tenant isolation: Municipal Admin cannot view or edit Company employee (404)', async () => {
      const getRes = await request(app)
        .get(`/api/v1/employees/${empId}`)
        .set('Authorization', `Bearer ${municipalAdminToken}`);
      expect(getRes.status).toBe(404);

      const patchRes = await request(app)
        .patch(`/api/v1/employees/${empId}`)
        .set('Authorization', `Bearer ${municipalAdminToken}`)
        .send({ shiftType: 'NIGHT' });
      expect(patchRes.status).toBe(404);
    });

    it('updates employee shift and status', async () => {
      const res = await request(app)
        .patch(`/api/v1/employees/${empId}`)
        .set('Authorization', `Bearer ${companyAdminToken}`)
        .send({ shiftType: 'MORNING', licenseExpiry: '2028-12-31' });

      expect(res.status).toBe(200);
      expect(res.body.data.shiftType).toBe('MORNING');
    });
  });

  describe('Collection Teams & Membership Guards', () => {
    it('creates a collection team and adds an active employee', async () => {
      const teamRes = await request(app)
        .post('/api/v1/employees/teams')
        .set('Authorization', `Bearer ${companyAdminToken}`)
        .send({
          teamCode: 'TEAM-TEST-BETA',
          name: 'Recycling Crew Beta',
          shiftType: 'AFTERNOON',
        });

      expect(teamRes.status).toBe(201);
      teamId = teamRes.body.data.id;
      createdTeamIds.push(teamId);

      const memberRes = await request(app)
        .post(`/api/v1/employees/teams/${teamId}/members`)
        .set('Authorization', `Bearer ${companyAdminToken}`)
        .send({ employeeId: empId, roleInTeam: 'DRIVER' });

      expect(memberRes.status).toBe(201);
      expect(memberRes.body.data.roleInTeam).toBe('DRIVER');
    });

    it('blocks adding a SUSPENDED employee to a collection team (409 Conflict)', async () => {
      const susRes = await request(app)
        .post('/api/v1/employees')
        .set('Authorization', `Bearer ${companyAdminToken}`)
        .send({
          employeeNumber: 'EMP-TEST-SUS',
          firstName: 'Suspended',
          lastName: 'Worker',
          phone: '+254-712-900999',
          employmentStatus: 'SUSPENDED',
        });
      suspendedEmpId = susRes.body.data.id;
      createdEmployeeIds.push(suspendedEmpId);

      const attempt = await request(app)
        .post(`/api/v1/employees/teams/${teamId}/members`)
        .set('Authorization', `Bearer ${companyAdminToken}`)
        .send({ employeeId: suspendedEmpId, roleInTeam: 'COLLECTOR' });

      expect(attempt.status).toBe(409);
      expect(attempt.body.error.message).toContain('SUSPENDED');
    });

    it('removes a member and deletes test team & employees cleanly', async () => {
      const rmRes = await request(app)
        .delete(`/api/v1/employees/teams/${teamId}/members/${empId}`)
        .set('Authorization', `Bearer ${companyAdminToken}`);
      expect(rmRes.status).toBe(200);

      const delTeam = await request(app)
        .delete(`/api/v1/employees/teams/${teamId}`)
        .set('Authorization', `Bearer ${companyAdminToken}`);
      expect(delTeam.status).toBe(200);
      createdTeamIds.length = 0;
    });
  });
});
