import { pino } from 'pino';
import type { Env } from '../config/env';

export function createLogger(env: Pick<Env, 'NODE_ENV' | 'LOG_LEVEL'>) {
  return pino({
    level: env.LOG_LEVEL,
    // Never write login details to the logs.
    redact: ['req.headers.authorization', 'req.headers.cookie', 'res.headers["set-cookie"]'],
    // Readable text while developing, JSON everywhere else.
    ...(env.NODE_ENV === 'development' && {
      transport: { target: 'pino-pretty', options: { ignore: 'pid,hostname' } },
    }),
  });
}

export type Logger = ReturnType<typeof createLogger>;
