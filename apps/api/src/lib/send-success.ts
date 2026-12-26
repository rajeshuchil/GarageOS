import type { Response } from 'express';

/** Sends the standard success response used by every endpoint. */
export function sendSuccess<T>(res: Response, data: T, status = 200) {
  res.status(status).json({ success: true, data, requestId: String(res.req.id) });
}
