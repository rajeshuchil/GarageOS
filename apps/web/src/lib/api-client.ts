import { apiErrorSchema, apiSuccessSchema } from '@garageos/shared';
import { z } from 'zod';
import { env } from './env';

export type ApiErrorCode = 'NETWORK_ERROR' | 'INVALID_RESPONSE' | (string & {});

export class ApiError extends Error {
  constructor(
    readonly code: ApiErrorCode,
    message: string,
    readonly status?: number,
    readonly requestId?: string,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

const TIMEOUT_MS = 10_000;

/**
 * Calls the Express API and checks that the answer has the expected shape.
 * Example: apiGet('/health/services', servicesHealthSchema)
 */
export async function apiGet<T extends z.ZodType>(
  path: string,
  dataSchema: T,
  signal?: AbortSignal,
): Promise<z.output<T>> {
  const timeout = AbortSignal.timeout(TIMEOUT_MS);
  let response: Response;
  try {
    response = await fetch(`${env.NEXT_PUBLIC_API_URL}/api/v1${path}`, {
      headers: { Accept: 'application/json' },
      signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
    });
  } catch {
    throw new ApiError('NETWORK_ERROR', 'The GarageOS API could not be reached.');
  }

  const body: unknown = await response.json().catch(() => null);

  if (!response.ok) {
    const failure = apiErrorSchema.safeParse(body);
    if (failure.success) {
      const { error, requestId } = failure.data;
      throw new ApiError(error.code, error.message, response.status, requestId);
    }
  }

  const envelope = apiSuccessSchema(z.unknown()).safeParse(body);
  const data = dataSchema.safeParse(envelope.data?.data);
  if (!response.ok || !envelope.success || !data.success) {
    throw new ApiError('INVALID_RESPONSE', 'The API sent an unexpected answer.', response.status);
  }
  return data.data;
}
