import { apiErrorSchema } from '@garageos/shared';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { getStatus } from '../src/modules/health/health.service';
import { createTestApp, silentLogger } from './helpers';

// MOCKED tests: the database and AI service are replaced with fakes.
const failing = async () => {
  throw new Error('connect ECONNREFUSED postgresql://admin:hidden-password@db:5432');
};

describe('GET /api/v1/health', () => {
  it('is 200 even when every dependency is down', async () => {
    const res = await request(createTestApp({ database: failing, ai: failing })).get(
      '/api/v1/health',
    );
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ success: true, data: { status: 'ok' } });
  });
});

describe('GET /api/v1/health/ready', () => {
  it('is 200 when the database works', async () => {
    const res = await request(createTestApp()).get('/api/v1/health/ready');
    expect(res.status).toBe(200);
    expect(res.body.data).toEqual({ status: 'ready', checks: { database: 'up' } });
  });

  it('stays 200 when only the optional AI service is down', async () => {
    const res = await request(createTestApp({ ai: failing })).get('/api/v1/health/ready');
    expect(res.status).toBe(200);
  });

  it('is 503 when the database is down, without leaking the reason', async () => {
    const res = await request(createTestApp({ database: failing })).get('/api/v1/health/ready');
    expect(res.status).toBe(503);
    expect(apiErrorSchema.parse(res.body).error).toMatchObject({
      code: 'NOT_READY',
      details: { checks: { database: 'down' } },
    });
    expect(res.text).not.toMatch(/hidden-password|ECONNREFUSED|postgresql/);
  });
});

describe('GET /api/v1/health/services', () => {
  it.each([
    [{}, { api: 'up', database: 'up', ai: 'up' }],
    [{ ai: failing }, { api: 'up', database: 'up', ai: 'down' }],
    [{ database: failing }, { api: 'up', database: 'down', ai: 'up' }],
  ])('reports each service separately (case %#)', async (checks, services) => {
    const res = await request(createTestApp(checks)).get('/api/v1/health/services');
    expect(res.status).toBe(200);
    expect(res.body.data).toEqual({ environment: 'test', services });
    expect(res.text).not.toContain('hidden-password');
  });
});

describe('getStatus', () => {
  it('reports "down" when a dependency never answers', async () => {
    const neverAnswers = () => new Promise(() => {});
    expect(await getStatus('database', neverAnswers, silentLogger, 20)).toBe('down');
  });
});
