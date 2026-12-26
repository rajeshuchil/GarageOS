import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { SystemStatus } from '@/features/system-status/system-status';

// MOCKED tests: the browser's fetch function is replaced, so no API is needed.
const answer = (services: object) =>
  Response.json({
    success: true,
    data: { environment: 'development', services },
    requestId: 'test',
  });

function show(fetchMock: typeof fetch) {
  vi.stubGlobal('fetch', fetchMock);
  render(
    <QueryClientProvider client={new QueryClient()}>
      <SystemStatus />
    </QueryClientProvider>,
  );
}

const row = (label: string) => within(screen.getByText(label).closest('li')!);

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('SystemStatus', () => {
  it('never shows "Connected" before the API has answered', () => {
    show(vi.fn(() => new Promise<Response>(() => {})));
    expect(screen.getAllByText('Checking')).toHaveLength(3);
    expect(screen.queryByText('Connected')).toBeNull();
  });

  it('shows what the API reports and how to start a stopped service', async () => {
    show(vi.fn(async () => answer({ api: 'up', database: 'up', ai: 'down' })));
    await screen.findByText('Ready to use. Only the optional AI service is off.');
    expect(row('Database').getByText('Connected')).toBeTruthy();
    expect(row('AI service (optional)').getByText('Not connected')).toBeTruthy();
    expect(row('AI service (optional)').getByText('pnpm dev:ai')).toBeTruthy();
  });

  it('marks the other services unknown when the API is down, and recovers on retry', async () => {
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockRejectedValueOnce(new TypeError('Failed to fetch'))
      .mockResolvedValueOnce(answer({ api: 'up', database: 'up', ai: 'up' }));
    show(fetchMock);

    await screen.findByText(/backend API is not answering/);
    expect(row('Backend API').getByText('Not connected')).toBeTruthy();
    expect(row('Database').getByText('Unknown')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Check again' }));
    await screen.findByText('Everything is connected.');
    expect(screen.getAllByText('Connected')).toHaveLength(3);
  });
});
