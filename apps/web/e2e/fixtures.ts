import { expect, test as base, type Page } from '@playwright/test';

/**
 * Every test fails if a page logs a script error, for example a React hydration error. The
 * browser's own note about a refused request (4xx) is expected in tests of refusals.
 */
export function watchErrors(page: Page, errors: string[]) {
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => {
    const text = message.text();
    const refused = /Failed to load resource: .* status of 4\d\d/.test(text);
    if (message.type() === 'error' && !refused) errors.push(text);
  });
}

export const test = base.extend<{ consoleErrors: string[] }>({
  consoleErrors: [
    async ({ page }, use) => {
      const errors: string[] = [];
      watchErrors(page, errors);
      await use(errors);
      expect(errors).toEqual([]);
    },
    { auto: true },
  ],
});

export const expectNoSidewaysScroll = async (page: Page) => {
  const extra = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  expect(extra, page.url()).toBeLessThanOrEqual(0);
};
