import type { Database } from '@garageos/database';
import { toNodeHandler } from 'better-auth/node';
import cors from 'cors';
import express, { Router } from 'express';
import helmet from 'helmet';
import { CLIENT_IP_HEADER, type Auth } from './auth/auth';
import type { Env } from './config/env';
import type { Logger } from './lib/logger';
import type { Mailer } from './lib/mailer';
import { requireSameOrigin, requireUser } from './middleware/access';
import { errorHandler, notFoundHandler } from './middleware/error-handler';
import { requestLogger } from './middleware/request-logger';
import { devRoutes } from './modules/dev/dev.routes';
import { garageRoutes } from './modules/garages/garages.routes';
import { healthRoutes } from './modules/health/health.routes';
import type { HealthChecks } from './modules/health/health.service';
import { invitationRoutes } from './modules/invitations/invitations.routes';
import { meRoutes } from './modules/me/me.routes';

export interface AppDependencies {
  env: Pick<Env, 'NODE_ENV' | 'CORS_ORIGINS'>;
  logger: Logger;
  healthChecks: HealthChecks;
  /** Sign-in and garages. Left out only by tests of the health endpoints. */
  accounts?: { auth: Auth; db: Database['db']; mailer: Mailer; previewEmails: boolean };
}

/**
 * Builds the Express app without starting it. Dependencies are passed in,
 * so tests can replace the database and AI service with fakes.
 */
export function createApp({ env, logger, healthChecks, accounts }: AppDependencies) {
  const app = express();

  app.use(requestLogger(logger));
  app.use(helmet());
  app.use(cors({ origin: env.CORS_ORIGINS, credentials: true, exposedHeaders: ['X-Request-Id'] }));

  if (accounts) {
    // Better Auth reads the request body itself, so it must come before express.json().
    const handler = toNodeHandler(accounts.auth);
    app.all('/api/auth/*splat', async (req, res) => {
      req.headers[CLIENT_IP_HEADER] = req.socket.remoteAddress ?? 'unknown';
      await handler(req, res);
    });
  }
  app.use(express.json({ limit: '100kb' }));

  const v1 = Router();
  v1.use(requireSameOrigin(env.CORS_ORIGINS));
  if (accounts) {
    const { auth, db, mailer, previewEmails } = accounts;
    // In production, details about our own services are for signed-in people only.
    if (env.NODE_ENV === 'production') v1.use('/health/services', requireUser(auth));
    v1.use('/me', meRoutes(auth, db));
    v1.use('/garages', garageRoutes(auth, db));
    v1.use('/invitations', invitationRoutes(auth, db));
    if (previewEmails) v1.use('/dev', devRoutes(mailer));
  }
  v1.use('/health', healthRoutes(healthChecks, env.NODE_ENV));
  app.use('/api/v1', v1);

  // These two must stay last.
  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
