import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { prisma } from '../src/config/database.js';

const app = createApp();

let superAdminToken: string;
let municipalAdminToken: string;
let companyAdminToken: string;

let munTeamId: string;
const createdComplaintIds: string[] = [];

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

  const teamsRes = await request(app)
    .get('/api/v1/employees/teams')
    .set('Authorization', `Bearer ${municipalAdminToken}`);
  munTeamId = teamsRes.body.data[0].id;
});

afterAll(async () => {
  if (createdComplaintIds.length > 0) {
    await prisma.complaint.deleteMany({ where: { id: { in: createdComplaintIds } } });
  }
  await prisma.$disconnect();
});

describe('Complaints & Illegal Dumping API', () => {
  let ticketId: string;

  it('requires authentication', async () => {
    const res = await request(app).get('/api/v1/complaints');
    expect(res.status).toBe(401);
  });

  it('isolates complaints & illegal dumping tickets by organization', async () => {
    const munRes = await request(app)
      .get('/api/v1/complaints')
      .set('Authorization', `Bearer ${municipalAdminToken}`);
    expect(munRes.status).toBe(200);
    const munTickets = (munRes.body.data as Array<{ ticketNumber: string }>).map((c) => c.ticketNumber);
    expect(munTickets).toContain('DMP-MUN-001');
    expect(munTickets).not.toContain('CMP-PVT-001');

    const saRes = await request(app)
      .get('/api/v1/complaints')
      .set('Authorization', `Bearer ${superAdminToken}`);
    const saTickets = (saRes.body.data as Array<{ ticketNumber: string }>).map((c) => c.ticketNumber);
    expect(saTickets).toContain('DMP-MUN-001');
    expect(saTickets).toContain('CMP-PVT-001');
  });

  it('logs a geo-tagged illegal dumping report and auto-flags isIllegalDumping', async () => {
    const res = await request(app)
      .post('/api/v1/complaints')
      .set('Authorization', `Bearer ${municipalAdminToken}`)
      .send({
        ticketNumber: 'DMP-TEST-901',
        category: 'ILLEGAL_DUMPING',
        severity: 'CRITICAL',
        title: 'Illegal chemical drum dumping behind public market',
        description: 'Four unlabelled plastic drums discarded in public alley.',
        reporterName: 'Jane Wanjiru',
        reporterPhone: '+254-700-332211',
        locationAddress: 'Market Alley 3, Central District',
        latitude: -1.2815,
        longitude: 36.8211,
      });

    expect(res.status).toBe(201);
    expect(res.body.data.isIllegalDumping).toBe(true);
    expect(res.body.data.latitude).toBe(-1.2815);
    expect(res.body.data.status).toBe('OPEN');
    ticketId = res.body.data.id;
    createdComplaintIds.push(ticketId);
  });

  it('enforces tenant isolation on single complaint access (returns 404)', async () => {
    const res = await request(app)
      .get(`/api/v1/complaints/${ticketId}`)
      .set('Authorization', `Bearer ${companyAdminToken}`);
    expect(res.status).toBe(404);
  });

  it('assigns cleanup team, adds investigation comment, and resolves ticket', async () => {
    const assignRes = await request(app)
      .post(`/api/v1/complaints/${ticketId}/assign`)
      .set('Authorization', `Bearer ${municipalAdminToken}`)
      .send({ assignedTeamId: munTeamId, notes: 'Hazmat assessment team dispatched' });
    expect(assignRes.status).toBe(200);
    expect(assignRes.body.data.status).toBe('ASSIGNED');

    const commentRes = await request(app)
      .post(`/api/v1/complaints/${ticketId}/comments`)
      .set('Authorization', `Bearer ${municipalAdminToken}`)
      .send({ comment: 'Site cordoned off and drums safely sealed for removal.', isInternal: false });
    expect(commentRes.status).toBe(201);

    const resolveRes = await request(app)
      .post(`/api/v1/complaints/${ticketId}/status`)
      .set('Authorization', `Bearer ${municipalAdminToken}`)
      .send({
        status: 'RESOLVED',
        resolutionNotes: 'All drums removed and transported to licensed hazardous treatment plant.',
      });
    expect(resolveRes.status).toBe(200);
    expect(resolveRes.body.data.status).toBe('RESOLVED');
    expect(resolveRes.body.data.resolvedAt).toBeTruthy();

    // Verify full comment trail persisted
    const detailRes = await request(app)
      .get(`/api/v1/complaints/${ticketId}`)
      .set('Authorization', `Bearer ${municipalAdminToken}`);
    expect(detailRes.body.data.comments.length).toBeGreaterThanOrEqual(3);
  });

  it('returns accurate complaints summary KPIs', async () => {
    const res = await request(app)
      .get('/api/v1/complaints/summary')
      .set('Authorization', `Bearer ${municipalAdminToken}`);
    expect(res.status).toBe(200);
    expect(res.body.data.illegalDumpingCount).toBeGreaterThanOrEqual(2);
    expect(res.body.data.resolvedCount).toBeGreaterThanOrEqual(1);
  });

  it('deletes test complaint cleanly', async () => {
    const delRes = await request(app)
      .delete(`/api/v1/complaints/${ticketId}`)
      .set('Authorization', `Bearer ${municipalAdminToken}`);
    expect(delRes.status).toBe(200);
    createdComplaintIds.length = 0;
  });
});
