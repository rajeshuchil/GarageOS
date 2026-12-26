import { afterEach, describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import { apiGet } from '@/lib/api-client';

// MOCKED tests: the browser's fetch function is replaced.
const schema = z.object({ value: z.number() });
const respond = (body: unknown, status = 200) =>
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => Response.json(body, { status })),
  );

afterEach(() => vi.unstubAllGlobals());

describe('apiGet', () => {
  it('returns the checked data and calls the versioned address', async () => {
    respond({ success: true, data: { value: 5 }, requestId: 'r1' });
    expect(await apiGet('/thing', schema)).toEqual({ value: 5 });
    expect(fetch).toHaveBeenCalledWith('http://api.test/api/v1/thing', expect.anything());
  });

  it('turns an API error into an ApiError with its code and request ID', async () => {
    respond({ success: false, error: { code: 'NOT_READY', message: 'No' }, requestId: 'r2' }, 503);
    await expect(apiGet('/thing', schema)).rejects.toMatchObject({
      code: 'NOT_READY',
      status: 503,
      requestId: 'r2',
    });
  });

  it.each([
    [{ success: true, data: { value: 'text' }, requestId: 'r3' }, 200],
    ['a proxy error page', 502],
  ])('rejects answers with the wrong shape (case %#)', async (body, status) => {
    respond(body, status);
    await expect(apiGet('/thing', schema)).rejects.toMatchObject({ code: 'INVALID_RESPONSE' });
  });
});
