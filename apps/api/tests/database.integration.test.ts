import { createDatabase } from '@garageos/database';
import request from 'supertest';
import { afterAll, describe, expect, it } from 'vitest';
import { createTestApp } from './helpers';

// REAL integration test: needs PostgreSQL running (pnpm db:up). It only runs "select 1".
const url = process.env.DATABASE_URL;
if (!url) throw new Error('DATABASE_URL is required for integration tests');

const working = createDatabase(url);
const wrongPassword = new URL(url);
wrongPassword.password = 'wrong';
const unauthorized = createDatabase(wrongPassword.toString());
// Port 1 is never used by PostgreSQL.
const unreachable = createDatabase('postgresql://user:pass@127.0.0.1:1/none');

afterAll(() => Promise.all([working, unauthorized, unreachable].map((db) => db.close())));

describe('GET /api/v1/health/ready with a real connection pool', () => {
  it('is 200 when PostgreSQL answers', async () => {
    const res = await request(createTestApp({ database: working.ping })).get(
      '/api/v1/health/ready',
    );
    expect(res.status).toBe(200);
  });

  it.each([
    ['the password is wrong', unauthorized],
    ['nothing is listening', unreachable],
  ])('is 503 when %s', async (_reason, database) => {
    const res = await request(createTestApp({ database: database.ping })).get(
      '/api/v1/health/ready',
    );
    expect(res.status).toBe(503);
  });
});
