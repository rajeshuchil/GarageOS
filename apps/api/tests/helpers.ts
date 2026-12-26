import { createApp } from '../src/app';
import { createLogger } from '../src/lib/logger';
import type { HealthChecks } from '../src/modules/health/health.service';

export const ALLOWED_ORIGIN = 'http://localhost:3000';
export const silentLogger = createLogger({ NODE_ENV: 'test', LOG_LEVEL: 'silent' });

/** Builds the app with fake checks that succeed unless a test replaces them. */
export function createTestApp(checks: Partial<HealthChecks> = {}) {
  return createApp({
    env: { NODE_ENV: 'test', CORS_ORIGINS: [ALLOWED_ORIGIN] },
    logger: silentLogger,
    healthChecks: { database: async () => {}, ai: async () => {}, ...checks },
  });
}
