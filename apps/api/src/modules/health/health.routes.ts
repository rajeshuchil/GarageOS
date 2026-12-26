import type { Liveness, Readiness, ServicesHealth } from '@garageos/shared';
import { Router } from 'express';
import type { Env } from '../../config/env';
import { AppError } from '../../lib/app-error';
import { sendSuccess } from '../../lib/send-success';
import { getStatus, type HealthChecks } from './health.service';

export function healthRoutes(checks: HealthChecks, environment: Env['NODE_ENV']) {
  const router = Router();

  // Health answers must always be fresh.
  router.use((_req, res, next) => {
    res.set('Cache-Control', 'no-store');
    next();
  });

  // Liveness: is this process running? Does not look at any dependency.
  router.get('/', (_req, res) => {
    sendSuccess<Liveness>(res, { status: 'ok', uptimeSeconds: Math.floor(process.uptime()) });
  });

  // Readiness: can the app do real work? The AI service is optional, so it is not included.
  router.get('/ready', async (req, res) => {
    const database = await getStatus('database', checks.database, req.log);
    if (database === 'down') {
      throw new AppError(503, 'NOT_READY', 'A required service is unavailable.', {
        checks: { database },
      });
    }
    sendSuccess<Readiness>(res, { status: 'ready', checks: { database } });
  });

  // Overview for the status screen. Always 200: the overview itself worked.
  router.get('/services', async (req, res) => {
    const [database, ai] = await Promise.all([
      getStatus('database', checks.database, req.log),
      getStatus('ai', checks.ai, req.log),
    ]);
    sendSuccess<ServicesHealth>(res, { environment, services: { api: 'up', database, ai } });
  });

  return router;
}
