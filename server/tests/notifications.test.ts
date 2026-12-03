import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { prisma } from '../src/config/database.js';

const app = createApp();

let municipalAdminToken: string;
let companyAdminToken: string;

const createdAnnouncementIds: string[] = [];
const createdNotificationIds: string[] = [];

beforeAll(async () => {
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
  if (createdNotificationIds.length > 0) {
    await prisma.notification.deleteMany({ where: { id: { in: createdNotificationIds } } });
  }
  if (createdAnnouncementIds.length > 0) {
    await prisma.announcement.deleteMany({ where: { id: { in: createdAnnouncementIds } } });
  }
  await prisma.$disconnect();
});

describe('Notifications & Communication API', () => {
  let announcementId: string;
  let companyNotifId: string;

  it('requires authentication', async () => {
    const res = await request(app).get('/api/v1/notifications');
    expect(res.status).toBe(401);
  });

  it('returns strictly scoped personal inbox and summary KPIs', async () => {
    const munRes = await request(app)
      .get('/api/v1/notifications')
      .set('Authorization', `Bearer ${municipalAdminToken}`);
    expect(munRes.status).toBe(200);
    const munTitles = (munRes.body.data as Array<{ title: string }>).map((n) => n.title);
    expect(munTitles.some((t) => t.includes('DMP-MUN-001'))).toBe(true);
    expect(munTitles.some((t) => t.includes('RCP-CF-2026-002'))).toBe(false);

    const sumRes = await request(app)
      .get('/api/v1/notifications/summary')
      .set('Authorization', `Bearer ${municipalAdminToken}`);
    expect(sumRes.status).toBe(200);
    expect(sumRes.body.data.total).toBeGreaterThanOrEqual(3);
  });

  it('broadcasts an organization announcement, fans out notifications, and isolates across tenants', async () => {
    const res = await request(app)
      .post('/api/v1/notifications/announcements')
      .set('Authorization', `Bearer ${companyAdminToken}`)
      .send({
        title: 'Test Fleet Safety Briefing',
        body: 'All crews must attend the 06:30 safety briefing on Friday.',
        priority: 'HIGH',
      });

    expect(res.status).toBe(201);
    expect(res.body.data.recipientCount).toBeGreaterThanOrEqual(1);
    announcementId = res.body.data.id;
    createdAnnouncementIds.push(announcementId);

    // Company admin received the fanned-out notification
    const inboxRes = await request(app)
      .get('/api/v1/notifications')
      .set('Authorization', `Bearer ${companyAdminToken}`);
    const match = (inboxRes.body.data as Array<{ id: string; title: string }>).find(
      (n) => n.title === 'Test Fleet Safety Briefing'
    );
    expect(match).toBeTruthy();
    companyNotifId = match!.id;
    createdNotificationIds.push(companyNotifId);

    // Municipal admin cannot mark or delete company admin's notification or announcement (404)
    const crossRead = await request(app)
      .patch(`/api/v1/notifications/${companyNotifId}/read`)
      .set('Authorization', `Bearer ${municipalAdminToken}`)
      .send({});
    expect(crossRead.status).toBe(404);

    const crossDelAnn = await request(app)
      .delete(`/api/v1/notifications/announcements/${announcementId}`)
      .set('Authorization', `Bearer ${municipalAdminToken}`);
    expect(crossDelAnn.status).toBe(404);
  });

  it('marks notification as read and deletes it from personal inbox', async () => {
    const readRes = await request(app)
      .patch(`/api/v1/notifications/${companyNotifId}/read`)
      .set('Authorization', `Bearer ${companyAdminToken}`)
      .send({});
    expect(readRes.status).toBe(200);
    expect(readRes.body.data.isRead).toBe(true);
    expect(readRes.body.data.readAt).toBeTruthy();

    const delRes = await request(app)
      .delete(`/api/v1/notifications/${companyNotifId}`)
      .set('Authorization', `Bearer ${companyAdminToken}`);
    expect(delRes.status).toBe(200);
    createdNotificationIds.length = 0;

    const delAnnRes = await request(app)
      .delete(`/api/v1/notifications/announcements/${announcementId}`)
      .set('Authorization', `Bearer ${companyAdminToken}`);
    expect(delAnnRes.status).toBe(200);
    createdAnnouncementIds.length = 0;
  });

  it('reads and updates user notification preferences', async () => {
    const getRes = await request(app)
      .get('/api/v1/notifications/preferences')
      .set('Authorization', `Bearer ${companyAdminToken}`);
    expect(getRes.status).toBe(200);
    expect(getRes.body.data.inAppEnabled).toBe(true);

    const patchRes = await request(app)
      .patch('/api/v1/notifications/preferences')
      .set('Authorization', `Bearer ${companyAdminToken}`)
      .send({ smsEnabled: true, fleetAlerts: false });
    expect(patchRes.status).toBe(200);
    expect(patchRes.body.data.smsEnabled).toBe(true);
    expect(patchRes.body.data.fleetAlerts).toBe(false);

    // Restore defaults
    await request(app)
      .patch('/api/v1/notifications/preferences')
      .set('Authorization', `Bearer ${companyAdminToken}`)
      .send({ smsEnabled: false, fleetAlerts: true });
  });

  it('runs cross-module operational alert sweep across invoices, contracts, and dumping hotspots', async () => {
    const res = await request(app)
      .post('/api/v1/notifications/dispatch-alerts')
      .set('Authorization', `Bearer ${municipalAdminToken}`)
      .send({});
    expect(res.status).toBe(200);
    expect(res.body.data.scanned.overdueInvoices).toBeGreaterThanOrEqual(1);
    expect(res.body.data.scanned.expiringContracts).toBeGreaterThanOrEqual(1);
    expect(res.body.data.scanned.criticalDumping).toBeGreaterThanOrEqual(1);
  });
});
