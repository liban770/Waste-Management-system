import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { prisma } from '../src/config/database.js';

const app = createApp();

let superAdminToken: string;
let municipalAdminToken: string;
let companyAdminToken: string;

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
  await prisma.$disconnect();
});

describe('Dashboard & Analytics API', () => {
  it('requires authentication to access dashboard', async () => {
    const res = await request(app).get('/api/v1/dashboard');
    expect(res.status).toBe(401);
  });

  it('returns platform-wide analytics for Super Administrator', async () => {
    const res = await request(app)
      .get('/api/v1/dashboard')
      .set('Authorization', `Bearer ${superAdminToken}`);

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.role).toBe('SUPER_ADMIN');

    // Overview KPIs
    const { overview, organizationsByStatus, platformTrends, recentOrganizations } = res.body.data;
    expect(overview.totalOrganizations).toBeGreaterThanOrEqual(3);
    expect(overview.totalMunicipalities).toBeGreaterThanOrEqual(1);
    expect(overview.totalPrivateCompanies).toBeGreaterThanOrEqual(2);
    expect(overview.totalUsers).toBeGreaterThanOrEqual(3);

    // Organization status breakdown
    expect(organizationsByStatus).toHaveProperty('active');
    expect(organizationsByStatus).toHaveProperty('pending');
    expect(organizationsByStatus.active).toBeGreaterThanOrEqual(2);

    // Platform Trends & Activity
    expect(Array.isArray(platformTrends.monthlyCollections)).toBe(true);
    expect(platformTrends.monthlyCollections.length).toBe(6);
    expect(Array.isArray(recentOrganizations)).toBe(true);
  });

  it('returns municipal operational analytics for Municipal Administrator', async () => {
    const res = await request(app)
      .get('/api/v1/dashboard')
      .set('Authorization', `Bearer ${municipalAdminToken}`);

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.role).toBe('MUNICIPALITY');

    const { organization, overview, collectionPerformance, wasteTrends, statusDistribution } = res.body.data;
    expect(organization.name).toBe('Metro City Sanitation Board');
    expect(overview.totalEmployees).toBeGreaterThanOrEqual(1);
    expect(overview.activeDistricts).toBeGreaterThan(0);
    expect(overview.activeNeighborhoods).toBeGreaterThan(0);
    expect(collectionPerformance.completionRate).toBeGreaterThan(0);

    expect(Array.isArray(wasteTrends)).toBe(true);
    expect(Array.isArray(statusDistribution)).toBe(true);
  });

  it('returns commercial waste metrics for Company Administrator', async () => {
    const res = await request(app)
      .get('/api/v1/dashboard')
      .set('Authorization', `Bearer ${companyAdminToken}`);

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.role).toBe('PRIVATE_COMPANY');

    const { organization, overview, performance, monthlyRevenueTrends } = res.body.data;
    expect(organization.name).toBe('CleanFuture Waste Solutions');
    expect(overview.totalCustomers).toBeGreaterThan(0);
    expect(overview.monthlyRevenueUsd).toBeGreaterThan(0);
    expect(overview.totalEmployees).toBeGreaterThanOrEqual(1);
    expect(performance.completionRate).toBeGreaterThan(0);

    expect(Array.isArray(monthlyRevenueTrends)).toBe(true);
    expect(monthlyRevenueTrends.length).toBe(6);
  });
});
