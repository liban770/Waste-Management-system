import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { prisma } from '../src/config/database.js';

const app = createApp();

let superAdminToken: string;
let municipalAdminToken: string;
let companyAdminToken: string;

let companyCustomerId: string;
const createdContractIds: string[] = [];
const createdPlanIds: string[] = [];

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

  const custRes = await request(app)
    .get('/api/v1/customers')
    .set('Authorization', `Bearer ${companyAdminToken}`);
  companyCustomerId = custRes.body.data.items[0].id;
});

afterAll(async () => {
  if (createdContractIds.length > 0) {
    await prisma.customerContract.deleteMany({ where: { id: { in: createdContractIds } } });
  }
  if (createdPlanIds.length > 0) {
    await prisma.servicePlan.deleteMany({ where: { id: { in: createdPlanIds } } });
  }
  await prisma.$disconnect();
});

describe('Contracts & Subscriptions API', () => {
  let planId: string;
  let contractId: string;

  it('requires authentication', async () => {
    const res = await request(app).get('/api/v1/contracts');
    expect(res.status).toBe(401);
  });

  it('isolates service plans and contracts by organization', async () => {
    const munRes = await request(app)
      .get('/api/v1/contracts')
      .set('Authorization', `Bearer ${municipalAdminToken}`);
    expect(munRes.status).toBe(200);
    const munNumbers = (munRes.body.data as Array<{ contractNumber: string }>).map((c) => c.contractNumber);
    expect(munNumbers).toContain('CTR-MUN-2026-001');
    expect(munNumbers).not.toContain('CTR-CF-2026-001');

    const companyRes = await request(app)
      .get('/api/v1/contracts/plans')
      .set('Authorization', `Bearer ${companyAdminToken}`);
    expect(companyRes.status).toBe(200);
    const companyPlanCodes = (companyRes.body.data as Array<{ planCode: string }>).map((p) => p.planCode);
    expect(companyPlanCodes).toContain('PLAN-CF-COM-PRO');
    expect(companyPlanCodes).not.toContain('PLAN-MUN-MKT-01');

    const saRes = await request(app)
      .get('/api/v1/contracts')
      .set('Authorization', `Bearer ${superAdminToken}`);
    const saNumbers = (saRes.body.data as Array<{ contractNumber: string }>).map((c) => c.contractNumber);
    expect(saNumbers).toContain('CTR-MUN-2026-001');
    expect(saNumbers).toContain('CTR-CF-2026-001');
  });

  it('creates a service plan and rejects duplicate plan codes', async () => {
    const res = await request(app)
      .post('/api/v1/contracts/plans')
      .set('Authorization', `Bearer ${companyAdminToken}`)
      .send({
        planCode: 'PLAN-TEST-901',
        name: 'Industrial Quarterly Heavy Haul',
        description: 'Quarterly bulk compactor pickup for industrial parks.',
        targetCustomerType: 'INDUSTRIAL',
        pickupFrequency: 'TWICE_WEEKLY',
        pickupsPerPeriod: 24,
        includedWeightKg: 10000,
        billingCycle: 'QUARTERLY',
        priceUsd: 900,
        overageRatePerKg: 0.08,
      });

    expect(res.status).toBe(201);
    expect(res.body.data.planCode).toBe('PLAN-TEST-901');
    expect(res.body.data.priceUsd).toBe(900);
    planId = res.body.data.id;
    createdPlanIds.push(planId);

    const dupRes = await request(app)
      .post('/api/v1/contracts/plans')
      .set('Authorization', `Bearer ${companyAdminToken}`)
      .send({
        planCode: 'PLAN-TEST-901',
        name: 'Duplicate Plan',
        priceUsd: 100,
      });
    expect(dupRes.status).toBe(409);
  });

  it('creates a draft contract inheriting plan pricing and computes MRR', async () => {
    const res = await request(app)
      .post('/api/v1/contracts')
      .set('Authorization', `Bearer ${companyAdminToken}`)
      .send({
        contractNumber: 'CTR-TEST-901',
        customerId: companyCustomerId,
        servicePlanId: planId,
        title: 'Test Industrial Waste Haulage Agreement',
        status: 'DRAFT',
        startDate: '2026-12-01',
        endDate: '2027-12-01',
        autoRenew: true,
        slaResponseHours: 12,
      });

    expect(res.status).toBe(201);
    expect(res.body.data.status).toBe('DRAFT');
    expect(res.body.data.billingCycle).toBe('QUARTERLY');
    expect(res.body.data.cyclePriceUsd).toBe(900);
    expect(res.body.data.monthlyEquivalentUsd).toBe(300);
    contractId = res.body.data.id;
    createdContractIds.push(contractId);
  });

  it('enforces tenant isolation on single contract access (returns 404)', async () => {
    const res = await request(app)
      .get(`/api/v1/contracts/${contractId}`)
      .set('Authorization', `Bearer ${municipalAdminToken}`);
    expect(res.status).toBe(404);
  });

  it('blocks deleting a service plan linked to active/draft contracts', async () => {
    const res = await request(app)
      .delete(`/api/v1/contracts/plans/${planId}`)
      .set('Authorization', `Bearer ${companyAdminToken}`);
    expect(res.status).toBe(409);
  });

  it('transitions contract through activate, pause, resume, renew, and cancel with full event trail', async () => {
    const actRes = await request(app)
      .post(`/api/v1/contracts/${contractId}/activate`)
      .set('Authorization', `Bearer ${companyAdminToken}`)
      .send({ notes: 'Signed by facility director' });
    expect(actRes.status).toBe(200);
    expect(actRes.body.data.status).toBe('ACTIVE');

    const pauseRes = await request(app)
      .post(`/api/v1/contracts/${contractId}/pause`)
      .set('Authorization', `Bearer ${companyAdminToken}`)
      .send({ notes: 'Temporary site renovation' });
    expect(pauseRes.status).toBe(200);
    expect(pauseRes.body.data.status).toBe('PAUSED');

    // Double pause rejected
    const doublePauseRes = await request(app)
      .post(`/api/v1/contracts/${contractId}/pause`)
      .set('Authorization', `Bearer ${companyAdminToken}`)
      .send({});
    expect(doublePauseRes.status).toBe(409);

    const resumeRes = await request(app)
      .post(`/api/v1/contracts/${contractId}/resume`)
      .set('Authorization', `Bearer ${companyAdminToken}`)
      .send({ notes: 'Operations resumed' });
    expect(resumeRes.status).toBe(200);
    expect(resumeRes.body.data.status).toBe('ACTIVE');

    const renewRes = await request(app)
      .post(`/api/v1/contracts/${contractId}/renew`)
      .set('Authorization', `Bearer ${companyAdminToken}`)
      .send({
        extensionMonths: 6,
        newCyclePriceUsd: 1050,
        notes: '6-month rate adjustment renewal',
      });
    expect(renewRes.status).toBe(200);
    expect(renewRes.body.data.renewalCount).toBe(1);
    expect(renewRes.body.data.cyclePriceUsd).toBe(1050);
    expect(renewRes.body.data.monthlyEquivalentUsd).toBe(350);

    const cancelRes = await request(app)
      .post(`/api/v1/contracts/${contractId}/cancel`)
      .set('Authorization', `Bearer ${companyAdminToken}`)
      .send({ reason: 'Customer merged facilities', terminate: false });
    expect(cancelRes.status).toBe(200);
    expect(cancelRes.body.data.status).toBe('CANCELLED');
    expect(cancelRes.body.data.autoRenew).toBe(false);

    // Renewing cancelled contract is blocked
    const renewCancelledRes = await request(app)
      .post(`/api/v1/contracts/${contractId}/renew`)
      .set('Authorization', `Bearer ${companyAdminToken}`)
      .send({ extensionMonths: 12 });
    expect(renewCancelledRes.status).toBe(409);

    // Check full lifecycle event timeline
    const detailRes = await request(app)
      .get(`/api/v1/contracts/${contractId}`)
      .set('Authorization', `Bearer ${companyAdminToken}`);
    expect(detailRes.status).toBe(200);
    expect(detailRes.body.data.events.length).toBeGreaterThanOrEqual(6);
  });

  it('returns accurate contract summary KPIs including MRR and ARR', async () => {
    const res = await request(app)
      .get('/api/v1/contracts/summary')
      .set('Authorization', `Bearer ${companyAdminToken}`);
    expect(res.status).toBe(200);
    expect(res.body.data.activeContracts).toBeGreaterThanOrEqual(1);
    expect(res.body.data.monthlyRecurringRevenueUsd).toBeGreaterThanOrEqual(450);
    expect(res.body.data.annualizedRunRateUsd).toBeCloseTo(
      res.body.data.monthlyRecurringRevenueUsd * 12,
      1
    );
  });

  it('deletes cancelled contract and now-unlinked service plan cleanly', async () => {
    const delCtr = await request(app)
      .delete(`/api/v1/contracts/${contractId}`)
      .set('Authorization', `Bearer ${companyAdminToken}`);
    expect(delCtr.status).toBe(200);
    createdContractIds.length = 0;

    const delPlan = await request(app)
      .delete(`/api/v1/contracts/plans/${planId}`)
      .set('Authorization', `Bearer ${companyAdminToken}`);
    expect(delPlan.status).toBe(200);
    createdPlanIds.length = 0;
  });
});
