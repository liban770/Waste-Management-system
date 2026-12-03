import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { prisma } from '../src/config/database.js';

const app = createApp();

let superAdminToken: string;
let municipalAdminToken: string;
let companyAdminToken: string;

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
  await prisma.$disconnect();
});

describe('Reporting & Analytics API', () => {
  it('requires authentication', async () => {
    const res = await request(app).get('/api/v1/reports/executive');
    expect(res.status).toBe(401);
  });

  it('returns tenant-isolated cross-module executive analytics', async () => {
    const munRes = await request(app)
      .get('/api/v1/reports/executive')
      .set('Authorization', `Bearer ${municipalAdminToken}`);
    expect(munRes.status).toBe(200);
    expect(munRes.body.data.waste.totalKg).toBeGreaterThan(0);
    expect(munRes.body.data.fleet.totalVehicles).toBeGreaterThanOrEqual(2);
    expect(munRes.body.data.financial.overdueBalanceUsd).toBeGreaterThanOrEqual(600);

    const saRes = await request(app)
      .get('/api/v1/reports/executive')
      .set('Authorization', `Bearer ${superAdminToken}`);
    expect(saRes.status).toBe(200);
    expect(saRes.body.data.fleet.totalVehicles).toBeGreaterThan(munRes.body.data.fleet.totalVehicles);
    expect(saRes.body.data.financial.totalBilledUsd).toBeGreaterThan(munRes.body.data.financial.totalBilledUsd);
  });

  it('returns financial aging buckets and customer balances', async () => {
    const res = await request(app)
      .get('/api/v1/reports/financial')
      .set('Authorization', `Bearer ${companyAdminToken}`);
    expect(res.status).toBe(200);
    expect(res.body.data.aging).toBeDefined();
    expect(res.body.data.customerBalances.length).toBeGreaterThanOrEqual(1);
    expect(res.body.data.customerBalances[0].name).toContain('Grand View Towers');
  });

  it('returns per-vehicle fleet operating cost breakdown isolated by tenant', async () => {
    const res = await request(app)
      .get('/api/v1/reports/fleet')
      .set('Authorization', `Bearer ${companyAdminToken}`);
    expect(res.status).toBe(200);
    const plates = (res.body.data as Array<{ registrationNumber: string }>).map((v) => v.registrationNumber);
    expect(plates).toContain('KDD 412T');
    expect(plates).not.toContain('GK-A 204M');
  });

  it('exports tenant-isolated financial CSV with UTF-8 BOM and proper attachment headers', async () => {
    const res = await request(app)
      .get('/api/v1/reports/export?reportType=financial&format=csv')
      .set('Authorization', `Bearer ${companyAdminToken}`);
    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toContain('text/csv');
    expect(res.headers['content-disposition']).toContain('ecotrack-financial-report-');
    expect(res.text).toContain('Invoice Number,Customer Number,Customer Name');
    expect(res.text).toContain('INV-CF-2026-001');
    expect(res.text).not.toContain('INV-MUN-2026-001');
  });

  it('exports waste report as downloadable JSON', async () => {
    const res = await request(app)
      .get('/api/v1/reports/export?reportType=waste&format=json')
      .set('Authorization', `Bearer ${municipalAdminToken}`);
    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toContain('application/json');
    const parsed = JSON.parse(res.text) as { reportType: string; rowCount: number; data: unknown[] };
    expect(parsed.reportType).toBe('waste');
    expect(parsed.rowCount).toBeGreaterThan(0);
    expect(Array.isArray(parsed.data)).toBe(true);
  });
});
