import type { ApiErrorBody } from '@garageos/shared';
import { APIError } from 'better-auth/api';
import type { ErrorRequestHandler, RequestHandler } from 'express';
import { ZodError } from 'zod';
import { AppError } from '../lib/app-error';

export const notFoundHandler: RequestHandler = () => {
  throw new AppError(404, 'NOT_FOUND', 'This endpoint does not exist.');
};

/** Turns anything that was thrown into an error that is safe to send to the browser. */
function toAppError(error: unknown): AppError {
  if (error instanceof AppError) return error;

  // Refusals from Better Auth, for example "already invited".
  if (error instanceof APIError && error.statusCode < 500) {
    return new AppError(
      error.statusCode,
      error.body?.code ?? 'REQUEST_REFUSED',
      error.body?.message ?? 'This action is not allowed.',
    );
  }

  if (error instanceof ZodError) {
    const details = error.issues.map(({ path, message }) => ({ path: path.join('.'), message }));
    return new AppError(400, 'VALIDATION_ERROR', 'Some of the submitted data is invalid.', details);
  }

  // Errors raised by express.json() carry a `type`.
  const type = error instanceof Error && 'type' in error ? error.type : undefined;
  if (type === 'entity.parse.failed') {
    return new AppError(400, 'INVALID_JSON', 'The request body is not valid JSON.');
  }
  if (type === 'entity.too.large') {
    return new AppError(413, 'PAYLOAD_TOO_LARGE', 'The request body is too large.');
  }

  return new AppError(500, 'INTERNAL_ERROR', 'Something went wrong. Please try again.');
}

// Express recognises an error handler by its four parameters, so `_next` must stay.
export const errorHandler: ErrorRequestHandler = (error, req, res, next) => {
  if (res.headersSent) return next(error);

  const appError = toAppError(error);
  // The full error goes only to the server log, never to the browser.
  if (appError.status >= 500 && !(error instanceof AppError)) {
    req.log.error({ err: error }, 'Unexpected error');
  }

  const body: ApiErrorBody = {
    success: false,
    error: { code: appError.code, message: appError.message, details: appError.details },
    requestId: String(req.id),
  };
  res.status(appError.status).json(body);
};
