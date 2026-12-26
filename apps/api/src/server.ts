import { createDatabase } from '@garageos/database';
import { createApp } from './app';
import { createAuth } from './auth/auth';
import { parseEnv, type Env } from './config/env';
import { createLogger } from './lib/logger';
import { createMailer } from './lib/mailer';
import { createAiServiceCheck } from './modules/health/ai-service.check';

function loadEnvOrExit(): Env {
  try {
    return parseEnv(process.env);
  } catch (error) {
    process.stderr.write(`${error instanceof Error ? error.message : String(error)}\n`);
    process.exit(1);
  }
}

const env = loadEnvOrExit();
const logger = createLogger(env);
const database = createDatabase(env.DATABASE_URL, {
  onIdleError: (error) => logger.warn({ err: error }, 'Database connection lost'),
});

// The email preview shows sign-in links, so it needs development mode and a local-only API.
const previewEmails =
  env.NODE_ENV !== 'production' && ['127.0.0.1', 'localhost', '::1'].includes(env.API_HOST);
const mailer = createMailer(previewEmails ? 'preview' : 'disabled', logger);
const auth = createAuth({ db: database.db, env, mailer, logger });

const app = createApp({
  accounts: { auth, db: database.db, mailer, previewEmails },
  env,
  logger,
  healthChecks: { database: database.ping, ai: createAiServiceCheck(env.AI_SERVICE_URL) },
});

const server = app.listen(env.API_PORT, env.API_HOST, (error) => {
  if (error) {
    logger.fatal({ err: error }, `Could not start on port ${env.API_PORT}`);
    process.exit(1);
  }
  logger.info(`API running at http://localhost:${env.API_PORT}/api/v1/health`);
});

let shuttingDown = false;

/** Finishes current requests and closes the database pool before exiting. */
function shutdown(signal: string) {
  if (shuttingDown) return;
  shuttingDown = true;
  logger.info(`${signal} received, shutting down`);

  // Give up if something refuses to finish.
  setTimeout(() => {
    logger.error('Shutdown took too long, forcing exit');
    process.exit(1);
  }, 10_000).unref();

  server.close(async () => {
    await database.close();
    logger.info('Shutdown complete');
    process.exit(0);
  });
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
