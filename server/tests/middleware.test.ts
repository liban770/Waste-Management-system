import express from 'express';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { createApp } from '../src/app.js';
import { AppError } from '../src/common/errors/AppError.js';
import { errorHandler } from '../src/common/middleware/errorHandler.js';
import { notFoundHandler } from '../src/common/middleware/notFound.js';
import { validate } from '../src/common/middleware/validate.js';
import { paginationQuerySchema, resolveSort, toPrismaPagination } from '../src/common/validators/common.schemas.js';

/** Builds a tiny app that uses the real middleware stack for isolated tests. */
function buildTestApp() {
  const app = express();
  app.use(express.json({ limit: '1kb' }));

  app.post(
    '/items',
    validate({ body: z.object({ name: z.string().min(2), quantity: z.number().positive() }) }),
    (req, res) => res.status(201).json({ success: true, data: req.body }),
  );
  app.get('/items', validate({ query: paginationQuerySchema }), (_req, res) =>
    res.json({ success: true, data: res.locals.validated?.query }),
  );
  app.get('/boom', () => {
    throw new Error('secret internal detail');
  });
  app.get('/conflict', () => {
    throw AppError.conflict('Duplicate registration number');
  });

  app.use(notFoundHandler);
  app.use(errorHandler);
  return app;
}

describe('centralized error handling', () => {
  const app = createApp();

  it('returns a 404 envelope for unknown routes', async () => {
    const res = await request(app).get('/api/v1/does-not-exist');
    expect(res.status).toBe(404);
    expect(res.body).toMatchObject({
      success: false,
      error: { code: 'NOT_FOUND', message: 'Route GET /api/v1/does-not-exist not found' },
    });
    expect(res.body.error.requestId).toBeTypeOf('string');
  });

  it('returns 400 for malformed JSON bodies', async () => {
    const res = await request(app)
      .post('/api/v1/health')
      .set('Content-Type', 'application/json')
      .send('{"broken": ');
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('BAD_REQUEST');
  });

  it('hides internal error messages from clients', async () => {
    const res = await request(buildTestApp()).get('/boom');
    expect(res.status).toBe(500);
    expect(res.body.error.code).toBe('INTERNAL_ERROR');
    expect(JSON.stringify(res.body)).not.toContain('secret internal detail');
  });

  it('maps AppError instances to their status and code', async () => {
    const res = await request(buildTestApp()).get('/conflict');
    expect(res.status).toBe(409);
    expect(res.body.error).toMatchObject({ code: 'CONFLICT', message: 'Duplicate registration number' });
  });

  it('returns 413 when the body exceeds the size limit', async () => {
    const res = await request(buildTestApp())
      .post('/items')
      .send({ name: 'x'.repeat(5000), quantity: 1 });
    expect(res.status).toBe(413);
    expect(res.body.error.code).toBe('PAYLOAD_TOO_LARGE');
  });
});

describe('validate middleware', () => {
  const app = buildTestApp();

  it('passes valid input and strips unknown keys', async () => {
    const res = await request(app).post('/items').send({ name: 'Plastic', quantity: 12.5, admin: true });
    expect(res.status).toBe(201);
    expect(res.body.data).toEqual({ name: 'Plastic', quantity: 12.5 });
  });

  it('rejects invalid input with 422 and field-level details', async () => {
    const res = await request(app).post('/items').send({ name: 'P', quantity: -1 });
    expect(res.status).toBe(422);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
    const paths = res.body.error.details.map((d: { path: string }) => d.path);
    expect(paths).toEqual(expect.arrayContaining(['name', 'quantity']));
  });

  it('coerces and defaults pagination query parameters', async () => {
    const res = await request(app).get('/items?page=3&pageSize=50&sortOrder=asc');
    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({ page: 3, pageSize: 50, sortOrder: 'asc' });

    const defaults = await request(app).get('/items');
    expect(defaults.body.data).toMatchObject({ page: 1, pageSize: 20, sortOrder: 'desc' });
  });

  it('rejects page sizes above the maximum', async () => {
    const res = await request(app).get('/items?pageSize=500');
    expect(res.status).toBe(422);
  });
});

describe('pagination helpers', () => {
  it('converts page/pageSize to skip/take', () => {
    expect(toPrismaPagination({ page: 1, pageSize: 20 })).toEqual({ skip: 0, take: 20 });
    expect(toPrismaPagination({ page: 4, pageSize: 25 })).toEqual({ skip: 75, take: 25 });
  });

  it('only allows whitelisted sort fields', () => {
    const allowed = ['createdAt', 'name'] as const;
    expect(resolveSort({ sortBy: 'name', sortOrder: 'asc' }, allowed, 'createdAt')).toEqual({ name: 'asc' });
    expect(resolveSort({ sortBy: 'passwordHash', sortOrder: 'asc' }, allowed, 'createdAt')).toEqual({
      createdAt: 'asc',
    });
  });
});
