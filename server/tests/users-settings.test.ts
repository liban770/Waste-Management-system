import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { prisma } from '../src/config/database.js';

const app = createApp();

let superAdminToken: string;
let municipalAdminToken: string;
let companyAdminToken: string;
let companyAdminId: string;
let supervisorRoleId: string;
let superAdminRoleId: string;

const createdUserIds: string[] = [];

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
  companyAdminId = caRes.body.data.user.id;

  const rolesRes = await request(app)
    .get('/api/v1/roles')
    .set('Authorization', `Bearer ${superAdminToken}`);
  const roles = rolesRes.body.data as Array<{ id: string; code: string }>;
  supervisorRoleId = roles.find((r) => r.code === 'SUPERVISOR')!.id;
  superAdminRoleId = roles.find((r) => r.code === 'SUPER_ADMIN')!.id;
});

afterAll(async () => {
  if (createdUserIds.length > 0) {
    await prisma.user.deleteMany({ where: { id: { in: createdUserIds } } });
  }
  await prisma.systemSetting.deleteMany({ where: { key: 'test.phase18.flag' } });
  await prisma.$disconnect();
});

describe('Users, Settings & Audit Logs API (Phase 18)', () => {
  let createdStaffId: string;

  it('requires authentication for users and settings endpoints', async () => {
    expect((await request(app).get('/api/v1/users')).status).toBe(401);
    expect((await request(app).get('/api/v1/settings/organization')).status).toBe(401);
    expect((await request(app).get('/api/v1/settings/audit-logs')).status).toBe(401);
  });

  it('isolates user accounts by organization and prevents SUPER_ADMIN privilege escalation', async () => {
    const listRes = await request(app)
      .get('/api/v1/users')
      .set('Authorization', `Bearer ${companyAdminToken}`);
    expect(listRes.status).toBe(200);
    const emails = (listRes.body.data as Array<{ email: string }>).map((u) => u.email);
    expect(emails).toContain('company.admin@cleanfuture.com');
    expect(emails).not.toContain('municipal.admin@metrocity.gov');
    expect(emails).not.toContain('superadmin@ecotrack.gov');

    // Attempt to assign SUPER_ADMIN role as Company Admin -> 403
    const escRes = await request(app)
      .post('/api/v1/users')
      .set('Authorization', `Bearer ${companyAdminToken}`)
      .send({
        email: 'escalate.test@cleanfuture.com',
        password: 'Password@2026!',
        firstName: 'Bad',
        lastName: 'Actor',
        roleTitle: 'Fake Admin',
        roleIds: [superAdminRoleId],
      });
    expect(escRes.status).toBe(403);
  });

  it('creates, updates, suspends, isolates, and deletes a staff user account', async () => {
    const createRes = await request(app)
      .post('/api/v1/users')
      .set('Authorization', `Bearer ${companyAdminToken}`)
      .send({
        email: 'phase18.supervisor@cleanfuture.com',
        password: 'Password@2026!',
        firstName: 'Lydia',
        lastName: 'Kamau',
        phoneNumber: '+254-711-556677',
        roleTitle: 'Field Supervisor',
        roleIds: [supervisorRoleId],
      });
    expect(createRes.status).toBe(201);
    expect(createRes.body.data.email).toBe('phase18.supervisor@cleanfuture.com');
    createdStaffId = createRes.body.data.id;
    createdUserIds.push(createdStaffId);

    // Cross-tenant lookup returns 404
    const crossRes = await request(app)
      .get(`/api/v1/users/${createdStaffId}`)
      .set('Authorization', `Bearer ${municipalAdminToken}`);
    expect(crossRes.status).toBe(404);

    // Self-suspension blocked (409)
    const selfSuspend = await request(app)
      .patch(`/api/v1/users/${companyAdminId}`)
      .set('Authorization', `Bearer ${companyAdminToken}`)
      .send({ status: 'SUSPENDED' });
    expect(selfSuspend.status).toBe(409);

    // Suspend new staff user
    const suspendRes = await request(app)
      .patch(`/api/v1/users/${createdStaffId}`)
      .set('Authorization', `Bearer ${companyAdminToken}`)
      .send({ status: 'SUSPENDED' });
    expect(suspendRes.status).toBe(200);
    expect(suspendRes.body.data.status).toBe('SUSPENDED');

    // Delete cleanly
    const delRes = await request(app)
      .delete(`/api/v1/users/${createdStaffId}`)
      .set('Authorization', `Bearer ${companyAdminToken}`);
    expect(delRes.status).toBe(200);
    createdUserIds.length = 0;
  });

  it('reads and updates organization settings and enforces Super Admin guard on system settings', async () => {
    const getOrg = await request(app)
      .get('/api/v1/settings/organization')
      .set('Authorization', `Bearer ${companyAdminToken}`);
    expect(getOrg.status).toBe(200);
    expect(getOrg.body.data.name).toBe('CleanFuture Waste Solutions');

    const patchOrg = await request(app)
      .patch('/api/v1/settings/organization')
      .set('Authorization', `Bearer ${companyAdminToken}`)
      .send({ city: 'Nairobi' });
    expect(patchOrg.status).toBe(200);
    expect(patchOrg.body.data.city).toBe('Nairobi');

    // Non-superadmin blocked from writing system settings (403)
    const nonSaSys = await request(app)
      .put('/api/v1/settings/system/test.phase18.flag')
      .set('Authorization', `Bearer ${companyAdminToken}`)
      .send({ value: 'blocked', isPublic: true });
    expect(nonSaSys.status).toBe(403);

    // Super Admin can upsert system setting
    const saSys = await request(app)
      .put('/api/v1/settings/system/test.phase18.flag')
      .set('Authorization', `Bearer ${superAdminToken}`)
      .send({ value: 'enabled', description: 'Phase 18 verification setting', isPublic: true });
    expect(saSys.status).toBe(200);
    expect(saSys.body.data.key).toBe('test.phase18.flag');
  });

  it('returns tenant-isolated security audit logs', async () => {
    const res = await request(app)
      .get('/api/v1/settings/audit-logs?limit=20')
      .set('Authorization', `Bearer ${companyAdminToken}`);
    expect(res.status).toBe(200);
    expect(Array.isArray(res.body.data)).toBe(true);
    expect(res.body.data.length).toBeGreaterThan(0);
    const actions = (res.body.data as Array<{ action: string }>).map((l) => l.action);
    expect(actions).toContain('ORGANIZATION_SETTINGS_UPDATED');
  });
});
