import { apiErrorSchema, apiSuccessSchema } from '@garageos/shared';
import { z } from 'zod';

export type ApiErrorCode = 'NETWORK_ERROR' | 'INVALID_RESPONSE' | (string & {});

export class ApiError extends Error {
  constructor(
    readonly code: ApiErrorCode,
    message: string,
    readonly status?: number,
    readonly requestId?: string,
    /** Extra facts about a refusal, for example which vehicle already has a registration. */
    readonly details?: unknown,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

const TIMEOUT_MS = 10_000;

/**
 * Calls the Express API, through the website's own /api address, and checks that the answer has
 * the expected shape. Example: apiGet('/health/services', servicesHealthSchema)
 */
export const apiGet = <T extends z.ZodType>(path: string, dataSchema: T, signal?: AbortSignal) =>
  call('GET', path, dataSchema, undefined, signal);

/** For requests that change something. The session cookie is sent by the browser itself. */
export const apiSend = <T extends z.ZodType>(
  method: 'POST' | 'PUT' | 'PATCH' | 'DELETE',
  path: string,
  dataSchema: T,
  body: unknown = {},
) => call(method, path, dataSchema, body);

async function call<T extends z.ZodType>(
  method: string,
  path: string,
  dataSchema: T,
  payload?: unknown,
  signal?: AbortSignal,
): Promise<z.output<T>> {
  const timeout = AbortSignal.timeout(TIMEOUT_MS);
  let response: Response;
  try {
    response = await fetch(`/api/v1${path}`, {
      method,
      headers: {
        Accept: 'application/json',
        ...(payload !== undefined && { 'Content-Type': 'application/json' }),
      },
      body: payload === undefined ? undefined : JSON.stringify(payload),
      signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
    });
  } catch {
    throw new ApiError('NETWORK_ERROR', 'The GarageOS API could not be reached.');
  }

  const body: unknown = await response.json().catch(() => null);
  // The website answers with a plain 500 when it cannot reach the API behind it.
  if (body === null && response.status >= 500) {
    throw new ApiError('NETWORK_ERROR', 'The GarageOS API could not be reached.');
  }

  if (!response.ok) {
    const failure = apiErrorSchema.safeParse(body);
    if (failure.success) {
      const { error, requestId } = failure.data;
      // The session ended while the page was open: leave, so no private data stays on screen.
      if (error.code === 'UNAUTHENTICATED' && typeof window !== 'undefined') {
        window.location.replace('/login');
      }
      throw new ApiError(error.code, error.message, response.status, requestId, error.details);
    }
  }

  const envelope = apiSuccessSchema(z.unknown()).safeParse(body);
  const data = dataSchema.safeParse(envelope.data?.data);
  if (!response.ok || !envelope.success || !data.success) {
    throw new ApiError('INVALID_RESPONSE', 'The API sent an unexpected answer.', response.status);
  }
  return data.data;
}

/** A message fit to show a person. */
export const messageOf = (error: unknown) =>
  error instanceof ApiError ? error.message : 'Something went wrong. Please try again.';
