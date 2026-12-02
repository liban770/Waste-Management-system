import request from 'supertest';
import { afterAll, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { prisma } from '../src/config/database.js';

const app = createApp();

afterAll(async () => {
  await prisma.$disconnect();
});

describe('POST /api/v1/auth/login', () => {
  it('authenticates valid credentials and returns accessToken and user profile', async () => {
    const res = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'superadmin@ecotrack.gov', password: 'Admin@EcoTrack2026!' });

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.accessToken).toBeTypeOf('string');
    expect(res.body.data.user).toMatchObject({
      email: 'superadmin@ecotrack.gov',
      isSuperAdmin: true,
    });
    expect(res.headers['set-cookie']).toBeDefined();
    expect(res.headers['set-cookie']?.[0]).toContain('ecotrack_refresh_token');
  });

  it('rejects invalid password with 401 UNAUTHORIZED', async () => {
    const res = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'superadmin@ecotrack.gov', password: 'WrongPassword123!' });

    expect(res.status).toBe(401);
    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('UNAUTHORIZED');
  });

  it('rejects unknown email with 401 UNAUTHORIZED', async () => {
    const res = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'ghost@nowhere.com', password: 'AnyPassword123!' });

    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('UNAUTHORIZED');
  });

  it('validates request payload with 422 for malformed email', async () => {
    const res = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'not-an-email', password: '123' });

    expect(res.status).toBe(422);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });
});

describe('POST /api/v1/auth/register', () => {
  const uniqueSuffix = Date.now();
  const newOrgData = {
    firstName: 'James',
    lastName: 'Sterling',
    email: `james.sterling.${uniqueSuffix}@apexwaste.com`,
    password: 'SecurePassword2026!',
    organizationName: `Apex Waste Management ${uniqueSuffix}`,
    organizationType: 'PRIVATE_COMPANY' as const,
    registrationNumber: `REG-APEX-${uniqueSuffix}`,
    organizationEmail: `contact.${uniqueSuffix}@apexwaste.com`,
    organizationPhone: '+1-555-0999',
    city: 'Springfield',
    country: 'United States',
  };

  it('registers a new organization and admin user with PENDING status', async () => {
    const res = await request(app).post('/api/v1/auth/register').send(newOrgData);

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data.organization).toMatchObject({
      name: newOrgData.organizationName,
      type: 'PRIVATE_COMPANY',
      status: 'PENDING',
    });
    expect(res.body.data.user).toMatchObject({
      email: newOrgData.email.toLowerCase(),
      firstName: 'James',
    });
  });

  it('rejects registration when email is already registered with 409 CONFLICT', async () => {
    const res = await request(app).post('/api/v1/auth/register').send(newOrgData);

    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('CONFLICT');
  });
});

describe('GET /api/v1/auth/me', () => {
  it('returns current user profile when authenticated', async () => {
    const loginRes = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'superadmin@ecotrack.gov', password: 'Admin@EcoTrack2026!' });

    const token = loginRes.body.data.accessToken;

    const meRes = await request(app)
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${token}`);

    expect(meRes.status).toBe(200);
    expect(meRes.body.success).toBe(true);
    expect(meRes.body.data).toMatchObject({
      email: 'superadmin@ecotrack.gov',
      isSuperAdmin: true,
    });
  });

  it('returns 401 UNAUTHORIZED when no token is provided', async () => {
    const res = await request(app).get('/api/v1/auth/me');

    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('UNAUTHORIZED');
  });

  it('returns 401 UNAUTHORIZED when an invalid token is provided', async () => {
    const res = await request(app)
      .get('/api/v1/auth/me')
      .set('Authorization', 'Bearer invalid.token.payload');

    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('UNAUTHORIZED');
  });
});

describe('POST /api/v1/auth/refresh & logout', () => {
  it('rotates refresh token and returns new access token', async () => {
    const loginRes = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'superadmin@ecotrack.gov', password: 'Admin@EcoTrack2026!' });

    const cookie = (loginRes.headers['set-cookie'] as unknown as string[]) ?? [];

    const refreshRes = await request(app)
      .post('/api/v1/auth/refresh')
      .set('Cookie', cookie);

    expect(refreshRes.status).toBe(200);
    expect(refreshRes.body.success).toBe(true);
    expect(refreshRes.body.data.accessToken).toBeTypeOf('string');
  });

  it('logs out and revokes the session', async () => {
    const loginRes = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'superadmin@ecotrack.gov', password: 'Admin@EcoTrack2026!' });

    const cookie = (loginRes.headers['set-cookie'] as unknown as string[]) ?? [];

    const logoutRes = await request(app)
      .post('/api/v1/auth/logout')
      .set('Cookie', cookie);

    expect(logoutRes.status).toBe(200);
    expect(logoutRes.body.success).toBe(true);
  });
});
