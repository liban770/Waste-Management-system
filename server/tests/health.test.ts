import request from 'supertest';
import { afterAll, describe, expect, it, vi } from 'vitest';
import { createApp } from '../src/app.js';
import { prisma } from '../src/config/database.js';

const app = createApp();
const skipDb = process.env.ECOTRACK_SKIP_DB_TESTS === 'true';

afterAll(async () => {
  await prisma.$disconnect();
});

describe('GET /api/v1/health (liveness)', () => {
  it('returns service status in the standard success envelope', async () => {
    const res = await request(app).get('/api/v1/health');

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data).toMatchObject({
      status: 'ok',
      service: 'ecotrack-api',
      environment: 'test',
    });
    expect(typeof res.body.data.uptimeSeconds).toBe('number');
    expect(new Date(res.body.data.timestamp).toString()).not.toBe('Invalid Date');
  });

  it('sets a request id and security headers', async () => {
    const res = await request(app).get('/api/v1/health');

    expect(res.headers['x-request-id']).toMatch(/^[A-Za-z0-9._-]+$/);
    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['x-powered-by']).toBeUndefined();
    expect(res.headers['content-security-policy']).toContain("default-src 'none'");
  });

  it('echoes a safe incoming request id and replaces an unsafe one', async () => {
    const safe = await request(app).get('/api/v1/health').set('X-Request-Id', 'trace-123');
    expect(safe.headers['x-request-id']).toBe('trace-123');

    const unsafe = await request(app).get('/api/v1/health').set('X-Request-Id', 'bad id <script>');
    expect(unsafe.headers['x-request-id']).not.toBe('bad id <script>');
  });
});

describe('GET /api/v1/health/ready (readiness)', () => {
  it.skipIf(skipDb)('returns 200 with database "up" against the real PostgreSQL database', async () => {
    const res = await request(app).get('/api/v1/health/ready');

    expect(res.status).toBe(200);
    expect(res.body.data.status).toBe('ok');
    expect(res.body.data.checks.database.status).toBe('up');
    expect(res.body.data.checks.database.latencyMs).toBeGreaterThanOrEqual(0);
  });

  it('returns 503 with database "down" when PostgreSQL is unreachable', async () => {
    const originalQueryRaw = prisma.$queryRaw;
    // Safely swap and restore the method without corrupting the PrismaClient instance
    (prisma as unknown as { $queryRaw: unknown }).$queryRaw = vi.fn().mockRejectedValue(new Error('connection refused'));

    try {
      const res = await request(app).get('/api/v1/health/ready');

      expect(res.status).toBe(503);
      expect(res.body.success).toBe(true);
      expect(res.body.data.status).toBe('degraded');
      expect(res.body.data.checks.database.status).toBe('down');
    } finally {
      (prisma as unknown as { $queryRaw: unknown }).$queryRaw = originalQueryRaw;
    }
  });
});

describe('CORS policy', () => {
  it('allows configured origins', async () => {
    const res = await request(app).get('/api/v1/health').set('Origin', 'http://localhost:5173');
    expect(res.status).toBe(200);
    expect(res.headers['access-control-allow-origin']).toBe('http://localhost:5173');
    expect(res.headers['access-control-allow-credentials']).toBe('true');
  });

  it('rejects unknown origins with a 403 error envelope', async () => {
    const res = await request(app).get('/api/v1/health').set('Origin', 'https://evil.example.com');
    expect(res.status).toBe(403);
    expect(res.body).toMatchObject({ success: false, error: { code: 'FORBIDDEN' } });
  });
});
