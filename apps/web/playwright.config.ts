import { defineConfig } from '@playwright/test';

// Browser tests against the production build. Run "pnpm db:up" and "pnpm build" first, and stop
// "pnpm dev": the tests start their own API on a separate database. They use the Google Chrome
// already installed, so no browser is downloaded.
export default defineConfig({
  testDir: './e2e',
  timeout: 30_000,
  forbidOnly: !!process.env.CI,
  reporter: 'list',
  use: {
    baseURL: 'http://localhost:3000',
    channel: 'chrome',
    viewport: { width: 1366, height: 768 },
    trace: 'retain-on-failure',
  },
  workers: 1,
  // Never reuse a running server: it might be connected to the development database.
  webServer: [
    {
      command: 'pnpm --filter @garageos/api start:e2e',
      url: 'http://127.0.0.1:4000/api/v1/health',
      reuseExistingServer: false,
      env: { NODE_ENV: 'test', AUTH_RATE_LIMIT: 'off', LOG_LEVEL: 'warn', API_PORT: '4000' },
    },
    { command: 'pnpm start', url: 'http://localhost:3000/login', reuseExistingServer: false },
  ],
});
