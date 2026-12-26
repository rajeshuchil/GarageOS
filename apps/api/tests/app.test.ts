import { apiErrorSchema } from '@garageos/shared';
import express from 'express';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { errorHandler } from '../src/middleware/error-handler';
import { requestLogger } from '../src/middleware/request-logger';
import { ALLOWED_ORIGIN, createTestApp, silentLogger } from './helpers';

describe('error responses', () => {
  it('unknown addresses return the standard error shape', async () => {
    const res = await request(createTestApp()).get('/api/v1/nothing-here');
    expect(res.status).toBe(404);
    const body = apiErrorSchema.parse(res.body);
    expect(body.error.code).toBe('NOT_FOUND');
    expect(body.requestId).toBe(res.headers['x-request-id']);
  });

  it.each([
    ['{broken', 400, 'INVALID_JSON'],
    [JSON.stringify({ text: 'x'.repeat(150_000) }), 413, 'PAYLOAD_TOO_LARGE'],
  ])('bad request bodies return the standard error shape (case %#)', async (body, status, code) => {
    const res = await request(createTestApp())
      .post('/api/v1/health')
      .type('application/json')
      .send(body);
    expect(res.status).toBe(status);
    expect(apiErrorSchema.parse(res.body).error.code).toBe(code);
  });

  it('unexpected errors return a generic 500 with no internal details', async () => {
    const app = express();
    app.use(requestLogger(silentLogger));
    app.get('/crash', () => {
      throw new Error('secret internal detail');
    });
    app.use(errorHandler);

    const res = await request(app).get('/crash');
    expect(res.status).toBe(500);
    expect(apiErrorSchema.parse(res.body).error.code).toBe('INTERNAL_ERROR');
    expect(res.text).not.toContain('secret internal detail');
  });
});

describe('request IDs', () => {
  it('keeps a safe incoming ID and replaces an unsafe one', async () => {
    const send = (id: string) =>
      request(createTestApp()).get('/api/v1/health').set('X-Request-Id', id);
    expect((await send('trace-123')).headers['x-request-id']).toBe('trace-123');
    expect((await send('bad id <script>')).headers['x-request-id']).toMatch(/^[0-9a-f-]{36}$/);
  });
});

describe('browser security headers', () => {
  it('allows only the configured frontend origin', async () => {
    const send = (origin: string) =>
      request(createTestApp()).get('/api/v1/health').set('Origin', origin);
    expect((await send(ALLOWED_ORIGIN)).headers['access-control-allow-origin']).toBe(
      ALLOWED_ORIGIN,
    );
    expect(
      (await send('https://evil.example')).headers['access-control-allow-origin'],
    ).toBeUndefined();
  });

  it('sets Helmet headers and hides Express', async () => {
    const res = await request(createTestApp()).get('/api/v1/health');
    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['x-powered-by']).toBeUndefined();
  });
});
