import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterEach, describe, expect, it } from 'vitest';
import { createAiServiceCheck } from '../src/modules/health/ai-service.check';

// Uses a small fake HTTP server in place of the Python service.
let server: Server | undefined;

async function startFakeAi(status: number, body: unknown) {
  server = createServer((_req, res) => {
    res.writeHead(status, { 'Content-Type': 'application/json' }).end(JSON.stringify(body));
  });
  await new Promise<void>((resolve) => server!.listen(0, '127.0.0.1', resolve));
  return `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
}

const stop = () =>
  new Promise<void>((resolve) => (server ? server.close(() => resolve()) : resolve()));

afterEach(async () => {
  await stop();
  server = undefined;
});

describe('createAiServiceCheck', () => {
  it('passes when the AI service is healthy', async () => {
    const url = await startFakeAi(200, { status: 'ok', service: 'garageos-ai' });
    await expect(createAiServiceCheck(url)()).resolves.toBeUndefined();
  });

  it.each([
    [500, { status: 'ok', service: 'garageos-ai' }],
    [200, { status: 'ok', service: 'some-other-app' }],
  ])('fails on a bad answer (case %#)', async (status, body) => {
    await expect(createAiServiceCheck(await startFakeAi(status, body))()).rejects.toThrow();
  });

  it('fails when nothing is listening', async () => {
    const url = await startFakeAi(200, {});
    await stop();
    await expect(createAiServiceCheck(url)()).rejects.toThrow();
  });
});
