import { describe, expect, it } from 'vitest';
import { parseEnv } from '../src/config/env';

const valid = {
  DATABASE_URL: 'postgresql://user:hidden-password@127.0.0.1:5433/db',
  CORS_ORIGINS: 'http://localhost:3000, https://app.example.com',
  AI_SERVICE_URL: 'http://127.0.0.1:8000',
};

describe('parseEnv', () => {
  it('accepts valid settings and fills in defaults', () => {
    expect(parseEnv(valid)).toMatchObject({
      NODE_ENV: 'development',
      API_PORT: 4000,
      CORS_ORIGINS: ['http://localhost:3000', 'https://app.example.com'],
    });
  });

  it.each([
    ['DATABASE_URL', undefined],
    ['DATABASE_URL', 'mysql://user:hidden-password@localhost/db'],
    ['API_PORT', '99999'],
    ['API_PORT', 'abc'],
    ['CORS_ORIGINS', '*'],
    ['CORS_ORIGINS', 'http://localhost:3000/'],
    ['AI_SERVICE_URL', 'not-a-url'],
    ['NODE_ENV', 'staging'],
  ])('rejects %s=%s and names the variable', (name, value) => {
    expect(() => parseEnv({ ...valid, [name]: value })).toThrow(name);
  });

  it('never prints the rejected value', () => {
    const parse = () => parseEnv({ ...valid, DATABASE_URL: 'mysql://u:hidden-password@h/db' });
    expect(parse).toThrow(expect.not.stringContaining('hidden-password'));
  });
});
