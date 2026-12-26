import { Router } from 'express';
import { AppError } from '../../lib/app-error';
import type { Mailer } from '../../lib/mailer';
import { sendSuccess } from '../../lib/send-success';

const LOCAL = /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/;

/** Development only (see app.ts). These emails contain sign-in links, so only this computer. */
export function devRoutes(mailer: Mailer) {
  const router = Router();
  router.get('/emails', (req, res) => {
    // Refuses a website that points its own domain name at this computer.
    const host = String(req.headers['x-forwarded-host'] ?? req.headers.host);
    if (!LOCAL.test(host)) throw new AppError(404, 'NOT_FOUND', 'This endpoint does not exist.');
    res.setHeader('Cache-Control', 'no-store');
    sendSuccess(res, mailer.preview());
  });
  return router;
}
