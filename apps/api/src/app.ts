import cors from 'cors';
import express, { Router } from 'express';
import helmet from 'helmet';
import type { Env } from './config/env';
import type { Logger } from './lib/logger';
import { errorHandler, notFoundHandler } from './middleware/error-handler';
import { requestLogger } from './middleware/request-logger';
import { healthRoutes } from './modules/health/health.routes';
import type { HealthChecks } from './modules/health/health.service';

export interface AppDependencies {
  env: Pick<Env, 'NODE_ENV' | 'CORS_ORIGINS'>;
  logger: Logger;
  healthChecks: HealthChecks;
}

/**
 * Builds the Express app without starting it. Dependencies are passed in,
 * so tests can replace the database and AI service with fakes.
 */
export function createApp({ env, logger, healthChecks }: AppDependencies) {
  const app = express();

  app.use(requestLogger(logger));
  app.use(helmet());
  app.use(cors({ origin: env.CORS_ORIGINS, exposedHeaders: ['X-Request-Id'] }));
  app.use(express.json({ limit: '100kb' }));

  const v1 = Router();
  v1.use('/health', healthRoutes(healthChecks, env.NODE_ENV));
  app.use('/api/v1', v1);

  // These two must stay last.
  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
