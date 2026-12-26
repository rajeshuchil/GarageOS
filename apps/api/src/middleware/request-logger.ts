import { randomUUID } from 'node:crypto';
import { pinoHttp } from 'pino-http';
import type { Logger } from '../lib/logger';

const SAFE_REQUEST_ID = /^[\w-]{1,64}$/;

export const safePath = (url: string) =>
  url.split('?')[0]!.replace(/(\/(?:invitations|reset-password)\/)[^/]+/g, '$1[hidden]');

/** Gives every request an ID and logs one line when the request finishes. */
export function requestLogger(logger: Logger) {
  return pinoHttp({
    logger,
    genReqId: (req, res) => {
      const incoming = req.headers['x-request-id'];
      const id =
        typeof incoming === 'string' && SAFE_REQUEST_ID.test(incoming) ? incoming : randomUUID();
      res.setHeader('X-Request-Id', id);
      return id;
    },
    customLogLevel: (_req, res, error) => {
      if (error || res.statusCode >= 500) return 'error';
      return res.statusCode >= 400 ? 'warn' : 'info';
    },
    serializers: {
      req: (req: { id: unknown; method: string; url: string }) => ({
        id: req.id,
        method: req.method,
        // Leave out the query string because it may contain personal data.
        // Invitation IDs and reset tokens work like passwords, so they are hidden too.
        url: safePath(req.url),
      }),
      res: (res: { statusCode: number }) => ({ statusCode: res.statusCode }),
    },
  });
}
