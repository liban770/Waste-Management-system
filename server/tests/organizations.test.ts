import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { prisma } from '../src/config/database.js';

const app = createApp();

let superAdminToken: string;
let municipalAdminToken: string;
let municipalityId: string;
let companyId: string;
let pendingOrgId: string;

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
  municipalityId = maRes.body.data.user.activeOrganization.id;

  // Find private company and pending org IDs
  const company = await prisma.organization.findFirstOrThrow({
    where: { registrationNumber: 'PVT-CLEAN-002' },
  });
  companyId = company.id;

  const pendingOrg = await prisma.organization.findFirstOrThrow({
    where: { registrationNumber: 'PVT-GREEN-003' },
  });
  pendingOrgId = pendingOrg.id;
});

afterAll(async () => {
  await prisma.$disconnect();
});

describe('Super Administrator Organization Management', () => {
  it('lists all organizations across types and statuses', async () => {
    const res = await request(app)
      .get('/api/v1/organizations')
      .set('Authorization', `Bearer ${superAdminToken}`);

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.length).toBeGreaterThanOrEqual(3);
    expect(res.body.meta?.pagination?.totalItems).toBeGreaterThanOrEqual(3);
  });

  it('filters organizations by status', async () => {
    const res = await request(app)
      .get('/api/v1/organizations?status=PENDING')
      .set('Authorization', `Bearer ${superAdminToken}`);

    expect(res.status).toBe(200);
    expect(res.body.data.every((o: { status: string }) => o.status === 'PENDING')).toBe(true);
  });

  it('allows Super Admin to approve a pending organization', async () => {
    const res = await request(app)
      .patch(`/api/v1/organizations/${pendingOrgId}/status`)
      .set('Authorization', `Bearer ${superAdminToken}`)
      .send({ status: 'ACTIVE' });

    expect(res.status).toBe(200);
    expect(res.body.data.status).toBe('ACTIVE');

    // Verify in database
    const org = await prisma.organization.findUnique({ where: { id: pendingOrgId } });
    expect(org?.status).toBe('ACTIVE');
  });

  it('allows Super Admin to suspend an active organization', async () => {
    const res = await request(app)
      .patch(`/api/v1/organizations/${pendingOrgId}/status`)
      .set('Authorization', `Bearer ${superAdminToken}`)
      .send({ status: 'SUSPENDED' });

    expect(res.status).toBe(200);
    expect(res.body.data.status).toBe('SUSPENDED');
  });
});

describe('Tenant Data Isolation (MANDATORY SECURITY RULE)', () => {
  it('restricts non-superadmin listing to their own organization only', async () => {
    const res = await request(app)
      .get('/api/v1/organizations')
      .set('Authorization', `Bearer ${municipalAdminToken}`);

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.length).toBe(1);
    expect(res.body.data[0].id).toBe(municipalityId);
  });

  it('allows an organization admin to view their own organization profile', async () => {
    const res = await request(app)
      .get(`/api/v1/organizations/${municipalityId}`)
      .set('Authorization', `Bearer ${municipalAdminToken}`);

    expect(res.status).toBe(200);
    expect(res.body.data.id).toBe(municipalityId);
  });

  it('strictly returns 404 NOT FOUND when Organization A attempts to view Organization B', async () => {
    // Municipal admin attempts to view Private Company
    const res = await request(app)
      .get(`/api/v1/organizations/${companyId}`)
      .set('Authorization', `Bearer ${municipalAdminToken}`);

    // Must return 404 to never leak the existence or data of Organization B
    expect(res.status).toBe(404);
    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('NOT_FOUND');
  });

  it('rejects non-superadmin status modification attempts with 403 FORBIDDEN', async () => {
    const res = await request(app)
      .patch(`/api/v1/organizations/${municipalityId}/status`)
      .set('Authorization', `Bearer ${municipalAdminToken}`)
      .send({ status: 'SUSPENDED' });

    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('FORBIDDEN');
  });
});
