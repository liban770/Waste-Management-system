import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { prisma } from '../src/config/database.js';

const app = createApp();

let superAdminToken: string;
let municipalAdminToken: string;
let companyAdminToken: string;
let createdCustomRoleId: string;

beforeAll(async () => {
  // Clean up any stale test role from previous runs
  await prisma.rolePermission.deleteMany({
    where: { role: { code: 'NIGHT_DISPATCHER' } },
  });
  await prisma.role.deleteMany({
    where: { code: 'NIGHT_DISPATCHER' },
  });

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
  // Cleanup test custom role if still present
  if (createdCustomRoleId) {
    await prisma.rolePermission.deleteMany({ where: { roleId: createdCustomRoleId } });
    await prisma.role.deleteMany({ where: { id: createdCustomRoleId } });
  }
  await prisma.$disconnect();
});

describe('RBAC Permissions & Roles API', () => {
  describe('Permissions catalog', () => {
    it('requires authentication to list permissions', async () => {
      const res = await request(app).get('/api/v1/roles/permissions');
      expect(res.status).toBe(401);
    });

    it('returns all system permissions for authenticated user with roles:view', async () => {
      const res = await request(app)
        .get('/api/v1/roles/permissions')
        .set('Authorization', `Bearer ${municipalAdminToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(Array.isArray(res.body.data)).toBe(true);
      expect(res.body.data.length).toBeGreaterThanOrEqual(36);
      expect(res.body.data[0]).toHaveProperty('code');
      expect(res.body.data[0]).toHaveProperty('module');
    });
  });

  describe('Roles listing and scoping', () => {
    it('lists system roles and organization roles', async () => {
      const res = await request(app)
        .get('/api/v1/roles')
        .set('Authorization', `Bearer ${municipalAdminToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.length).toBeGreaterThanOrEqual(9);

      // Verify system roles are present
      const systemRoles = res.body.data.filter((r: { isSystem: boolean }) => r.isSystem);
      expect(systemRoles.length).toBeGreaterThanOrEqual(9);
    });

    it('Super admin sees all roles including across organizations', async () => {
      const res = await request(app)
        .get('/api/v1/roles')
        .set('Authorization', `Bearer ${superAdminToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.length).toBeGreaterThanOrEqual(9);
    });
  });

  describe('Custom role lifecycle and tenant isolation', () => {
    it('allows municipal admin to create an organization-scoped custom role', async () => {
      const res = await request(app)
        .post('/api/v1/roles')
        .set('Authorization', `Bearer ${municipalAdminToken}`)
        .send({
          name: 'Night Sanitation Dispatcher',
          code: 'NIGHT_DISPATCHER',
          description: 'Coordinates night waste collection operations',
          permissionCodes: ['collections:view', 'collections:create', 'routes:view'],
        });

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data.name).toBe('Night Sanitation Dispatcher');
      expect(res.body.data.code).toBe('NIGHT_DISPATCHER');
      expect(res.body.data.isSystem).toBe(false);
      expect(res.body.data.rolePermissions.length).toBe(3);
      createdCustomRoleId = res.body.data.id;
    });

    it('enforces unique role code per organization', async () => {
      const res = await request(app)
        .post('/api/v1/roles')
        .set('Authorization', `Bearer ${municipalAdminToken}`)
        .send({
          name: 'Duplicate Dispatcher',
          code: 'NIGHT_DISPATCHER',
          permissionCodes: ['collections:view'],
        });

      expect(res.status).toBe(409);
    });

    it('allows the creator organization to fetch the custom role', async () => {
      const res = await request(app)
        .get(`/api/v1/roles/${createdCustomRoleId}`)
        .set('Authorization', `Bearer ${municipalAdminToken}`);

      expect(res.status).toBe(200);
      expect(res.body.data.id).toBe(createdCustomRoleId);
    });

    it('strictly isolates tenant data: another organization gets 404 for this role', async () => {
      const res = await request(app)
        .get(`/api/v1/roles/${createdCustomRoleId}`)
        .set('Authorization', `Bearer ${companyAdminToken}`);

      expect(res.status).toBe(404);
      expect(res.body.error.code).toBe('NOT_FOUND');
    });

    it('allows updating a custom role', async () => {
      const res = await request(app)
        .patch(`/api/v1/roles/${createdCustomRoleId}`)
        .set('Authorization', `Bearer ${municipalAdminToken}`)
        .send({
          name: 'Night Sanitation Senior Dispatcher',
          permissionCodes: ['collections:view', 'collections:create', 'routes:view', 'schedules:view'],
        });

      expect(res.status).toBe(200);
      expect(res.body.data.name).toBe('Night Sanitation Senior Dispatcher');
      expect(res.body.data.rolePermissions.length).toBe(4);
    });

    it('prevents non-superadmin from modifying system roles', async () => {
      const systemRole = await prisma.role.findFirstOrThrow({
        where: { code: 'OPERATIONS_MANAGER', isSystem: true },
      });

      const res = await request(app)
        .patch(`/api/v1/roles/${systemRole.id}`)
        .set('Authorization', `Bearer ${municipalAdminToken}`)
        .send({ name: 'Tampered System Role' });

      expect(res.status).toBe(403);
    });

    it('allows deleting a custom role', async () => {
      const res = await request(app)
        .delete(`/api/v1/roles/${createdCustomRoleId}`)
        .set('Authorization', `Bearer ${municipalAdminToken}`);

      expect(res.status).toBe(200);
      expect(res.body.data.message).toBe('Role deleted successfully');

      // Verify it is gone
      const check = await request(app)
        .get(`/api/v1/roles/${createdCustomRoleId}`)
        .set('Authorization', `Bearer ${municipalAdminToken}`);
      expect(check.status).toBe(404);
      createdCustomRoleId = '';
    });

    it('prevents deleting system roles', async () => {
      const systemRole = await prisma.role.findFirstOrThrow({
        where: { code: 'DRIVER', isSystem: true },
      });

      const res = await request(app)
        .delete(`/api/v1/roles/${systemRole.id}`)
        .set('Authorization', `Bearer ${superAdminToken}`);

      expect(res.status).toBe(403);
    });
  });
});
