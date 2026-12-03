import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { prisma } from '../src/config/database.js';

const app = createApp();

let superAdminToken: string;
let municipalAdminToken: string;
let companyAdminToken: string;

let companyCustomerId: string;
let companyContractId: string;
const createdInvoiceIds: string[] = [];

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

  const ctrRes = await request(app)
    .get('/api/v1/contracts')
    .set('Authorization', `Bearer ${companyAdminToken}`);
  companyContractId = ctrRes.body.data[0].id;
});

afterAll(async () => {
  if (createdInvoiceIds.length > 0) {
    await prisma.invoice.deleteMany({ where: { id: { in: createdInvoiceIds } } });
  }
  await prisma.$disconnect();
});

describe('Billing & Payments API', () => {
  let invoiceId: string;
  let draftInvoiceId: string;
  let payment1Id: string;

  it('requires authentication', async () => {
    const res = await request(app).get('/api/v1/billing/invoices');
    expect(res.status).toBe(401);
  });

  it('isolates invoices and payment receipts by organization', async () => {
    const munRes = await request(app)
      .get('/api/v1/billing/invoices')
      .set('Authorization', `Bearer ${municipalAdminToken}`);
    expect(munRes.status).toBe(200);
    const munNums = (munRes.body.data as Array<{ invoiceNumber: string }>).map((i) => i.invoiceNumber);
    expect(munNums).toContain('INV-MUN-2026-001');
    expect(munNums).not.toContain('INV-CF-2026-001');

    const saRes = await request(app)
      .get('/api/v1/billing/invoices')
      .set('Authorization', `Bearer ${superAdminToken}`);
    const saNums = (saRes.body.data as Array<{ invoiceNumber: string }>).map((i) => i.invoiceNumber);
    expect(saNums).toContain('INV-MUN-2026-001');
    expect(saNums).toContain('INV-CF-2026-001');
  });

  it('generates an invoice from an active contract with exact tax math', async () => {
    const res = await request(app)
      .post('/api/v1/billing/invoices/generate-from-contract')
      .set('Authorization', `Bearer ${companyAdminToken}`)
      .send({
        contractId: companyContractId,
        invoiceNumber: 'INV-TEST-901',
        status: 'ISSUED',
        dueDate: '2027-01-15',
        taxRatePercent: 10,
        discountUsd: 50,
        notes: 'Automated billing test cycle',
      });

    expect(res.status).toBe(201);
    // Contract price 450 - 50 discount = 400 taxable + 10% tax (40) = 440 total
    expect(res.body.data.subtotalUsd).toBe(450);
    expect(res.body.data.discountUsd).toBe(50);
    expect(res.body.data.taxAmountUsd).toBe(40);
    expect(res.body.data.totalAmountUsd).toBe(440);
    expect(res.body.data.balanceDueUsd).toBe(440);
    expect(res.body.data.status).toBe('ISSUED');
    invoiceId = res.body.data.id;
    createdInvoiceIds.push(invoiceId);
  });

  it('enforces tenant isolation on single invoice access (returns 404)', async () => {
    const res = await request(app)
      .get(`/api/v1/billing/invoices/${invoiceId}`)
      .set('Authorization', `Bearer ${municipalAdminToken}`);
    expect(res.status).toBe(404);
  });

  it('rejects overpayment and transitions ISSUED -> PARTIALLY_PAID -> PAID', async () => {
    // Overpayment guard
    const overRes = await request(app)
      .post('/api/v1/billing/payments')
      .set('Authorization', `Bearer ${companyAdminToken}`)
      .send({
        invoiceId,
        amountUsd: 500,
        paymentMethod: 'BANK_TRANSFER',
      });
    expect(overRes.status).toBe(409);

    // Partial payment ($200)
    const pay1Res = await request(app)
      .post('/api/v1/billing/payments')
      .set('Authorization', `Bearer ${companyAdminToken}`)
      .send({
        receiptNumber: 'RCP-TEST-901A',
        invoiceId,
        amountUsd: 200,
        paymentMethod: 'MOBILE_MONEY',
        referenceNumber: 'MPESA-TEST01',
      });
    expect(pay1Res.status).toBe(201);
    payment1Id = pay1Res.body.data.id;

    const afterPay1 = await request(app)
      .get(`/api/v1/billing/invoices/${invoiceId}`)
      .set('Authorization', `Bearer ${companyAdminToken}`);
    expect(afterPay1.body.data.status).toBe('PARTIALLY_PAID');
    expect(afterPay1.body.data.amountPaidUsd).toBe(200);
    expect(afterPay1.body.data.balanceDueUsd).toBe(240);

    // Voiding an invoice with payments is blocked (409)
    const voidBlockedRes = await request(app)
      .post(`/api/v1/billing/invoices/${invoiceId}/void`)
      .set('Authorization', `Bearer ${companyAdminToken}`)
      .send({ reason: 'Should fail because payment exists' });
    expect(voidBlockedRes.status).toBe(409);

    // Final payment ($240)
    const pay2Res = await request(app)
      .post('/api/v1/billing/payments')
      .set('Authorization', `Bearer ${companyAdminToken}`)
      .send({
        receiptNumber: 'RCP-TEST-901B',
        invoiceId,
        amountUsd: 240,
        paymentMethod: 'BANK_TRANSFER',
        referenceNumber: 'EFT-TEST02',
      });
    expect(pay2Res.status).toBe(201);

    const afterPay2 = await request(app)
      .get(`/api/v1/billing/invoices/${invoiceId}`)
      .set('Authorization', `Bearer ${companyAdminToken}`);
    expect(afterPay2.body.data.status).toBe('PAID');
    expect(afterPay2.body.data.balanceDueUsd).toBe(0);
    expect(afterPay2.body.data.paidAt).toBeTruthy();
  });

  it('refunds a payment and accurately restores invoice balance and status', async () => {
    const refundRes = await request(app)
      .post(`/api/v1/billing/payments/${payment1Id}/refund`)
      .set('Authorization', `Bearer ${companyAdminToken}`)
      .send({ reason: 'Reversed duplicate mobile transfer' });
    expect(refundRes.status).toBe(200);
    expect(refundRes.body.data.status).toBe('REFUNDED');

    const afterRefund = await request(app)
      .get(`/api/v1/billing/invoices/${invoiceId}`)
      .set('Authorization', `Bearer ${companyAdminToken}`);
    expect(afterRefund.body.data.status).toBe('PARTIALLY_PAID');
    expect(afterRefund.body.data.amountPaidUsd).toBe(240);
    expect(afterRefund.body.data.balanceDueUsd).toBe(200);
  });

  it('creates a DRAFT invoice, blocks payment while DRAFT, issues it, voids it, and deletes it', async () => {
    const createRes = await request(app)
      .post('/api/v1/billing/invoices')
      .set('Authorization', `Bearer ${companyAdminToken}`)
      .send({
        invoiceNumber: 'INV-TEST-DRAFT-902',
        customerId: companyCustomerId,
        status: 'DRAFT',
        dueDate: '2027-02-01',
        taxRatePercent: 0,
        items: [{ description: 'Ad-hoc Skip Bin Delivery', quantity: 2, unit: 'TRIP', unitPriceUsd: 75 }],
      });
    expect(createRes.status).toBe(201);
    expect(createRes.body.data.totalAmountUsd).toBe(150);
    draftInvoiceId = createRes.body.data.id;
    createdInvoiceIds.push(draftInvoiceId);

    // Payment blocked while DRAFT
    const draftPay = await request(app)
      .post('/api/v1/billing/payments')
      .set('Authorization', `Bearer ${companyAdminToken}`)
      .send({ invoiceId: draftInvoiceId, amountUsd: 50, paymentMethod: 'CASH' });
    expect(draftPay.status).toBe(409);

    // Issue draft
    const issueRes = await request(app)
      .post(`/api/v1/billing/invoices/${draftInvoiceId}/issue`)
      .set('Authorization', `Bearer ${companyAdminToken}`)
      .send({});
    expect(issueRes.status).toBe(200);
    expect(issueRes.body.data.status).toBe('ISSUED');

    // Void unpaid invoice
    const voidRes = await request(app)
      .post(`/api/v1/billing/invoices/${draftInvoiceId}/void`)
      .set('Authorization', `Bearer ${companyAdminToken}`)
      .send({ reason: 'Cancelled before service delivery' });
    expect(voidRes.status).toBe(200);
    expect(voidRes.body.data.status).toBe('VOID');
    expect(voidRes.body.data.balanceDueUsd).toBe(0);

    // Delete VOID invoice cleanly
    const delRes = await request(app)
      .delete(`/api/v1/billing/invoices/${draftInvoiceId}`)
      .set('Authorization', `Bearer ${companyAdminToken}`);
    expect(delRes.status).toBe(200);
  });

  it('returns accurate billing summary KPIs and customer financial statement', async () => {
    const sumRes = await request(app)
      .get('/api/v1/billing/summary')
      .set('Authorization', `Bearer ${companyAdminToken}`);
    expect(sumRes.status).toBe(200);
    expect(sumRes.body.data.totalCollectedUsd).toBeGreaterThanOrEqual(772);
    expect(sumRes.body.data.outstandingBalanceUsd).toBeGreaterThanOrEqual(313);

    const stmtRes = await request(app)
      .get(`/api/v1/billing/customers/${companyCustomerId}/statement`)
      .set('Authorization', `Bearer ${companyAdminToken}`);
    expect(stmtRes.status).toBe(200);
    expect(stmtRes.body.data.customer.id).toBe(companyCustomerId);
    expect(stmtRes.body.data.invoices.length).toBeGreaterThanOrEqual(2);
    expect(stmtRes.body.data.payments.length).toBeGreaterThanOrEqual(2);
  });
});
