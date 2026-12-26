import { expect, test as base } from '@playwright/test';

// Every test also fails if the page logs an error, for example a React hydration error.
// The status screen is excluded: without the API running, a failed request is expected there.
const test = base.extend<{ consoleErrors: string[] }>({
  consoleErrors: [
    async ({ page }, use) => {
      const errors: string[] = [];
      page.on('pageerror', (error) => errors.push(error.message));
      page.on('console', (message) => {
        if (message.type() === 'error' && !page.url().includes('system-status')) {
          errors.push(message.text());
        }
      });
      await use(errors);
      expect(errors).toEqual([]);
    },
    { auto: true },
  ],
});

test.beforeEach(async ({ page }) => {
  await page.goto('/');
});

test('opens the dashboard, clearly marked as demo data', async ({ page }) => {
  await expect(page).toHaveURL(/\/dashboard$/);
  await expect(page.getByText('Demo data', { exact: true })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'What to do next' })).toBeVisible();
});

test('changing the date range changes the money figures', async ({ page }) => {
  const collected = page.getByTestId('collected');
  const week = await collected.innerText();
  await page.getByRole('button', { name: '30 days' }).click();
  await expect(collected).not.toHaveText(week);
  await page.getByRole('button', { name: 'Show as table' }).click();
  await expect(page.getByRole('columnheader', { name: 'Previous' })).toBeVisible();
});

test('filters, searches and sorts job cards, then opens one', async ({ page }) => {
  const rows = page.locator('tbody tr').filter({ hasText: 'JC-' });
  await page
    .getByRole('button', { name: /^Ready for delivery \d/ })
    .last()
    .click();
  await expect(rows).toHaveCount(3);

  await page.getByRole('searchbox', { name: 'Search job cards' }).fill('priya');
  await expect(rows).toHaveCount(1);
  await page.getByRole('searchbox', { name: 'Search job cards' }).fill('zzzz');
  await expect(page.getByText('No job cards match')).toBeVisible();
  await page.getByRole('button', { name: 'Clear search and filters' }).click();

  await page.getByRole('button', { name: 'Estimate', exact: true }).click();
  await expect(page.getByRole('columnheader', { name: 'Estimate' })).toHaveAttribute(
    'aria-sort',
    'ascending',
  );

  const jobButton = rows.first().getByRole('button', { name: /^JC-/ });
  await jobButton.click();
  await expect(page.getByRole('dialog')).toContainText('Estimate');
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toBeHidden();
  await expect(jobButton).toBeFocused();
});

test('Ctrl+K searches by registration typed with spaces', async ({ page }) => {
  await page.getByRole('heading', { name: 'Dashboard' }).waitFor();
  await page.keyboard.press('Control+k');
  await page.getByPlaceholder('Search name, plate, phone or job number').fill('ka 19 mc 4821');
  await expect(page.getByRole('option').first()).toContainText('Arjun Shetty');
  await page.keyboard.press('Enter');
  await expect(page.getByRole('dialog')).toContainText('Royal Enfield Classic 350');
});

test('new job card form validates, warns before discarding and saves nothing', async ({ page }) => {
  await page.getByRole('main').getByRole('button', { name: 'New job card' }).click();
  await page.getByRole('button', { name: 'Check details' }).click();
  await expect(page.getByText('Choose the vehicle that came in')).toBeVisible();

  await page.getByLabel('Customer’s complaint').fill('Front brake makes a noise');
  await page.keyboard.press('Escape');
  await expect(page.getByText('Discard this draft?')).toBeVisible();
  await page.getByRole('button', { name: 'Keep editing' }).click();

  await page.getByLabel('Vehicle', { exact: true }).selectOption({ index: 1 });
  await page.getByLabel('Odometer (km)').fill('18420');
  await page.getByRole('button', { name: 'Check details' }).click();
  await expect(page.getByText('Nothing was saved.')).toBeVisible();
});

test('remembers the new-garage view, sidebar and theme after a reload', async ({ page }) => {
  await page.getByRole('button', { name: 'Collapse sidebar' }).click();
  await page.getByRole('button', { name: 'Change theme' }).click();
  await page.getByRole('menuitem', { name: 'Dark' }).click();
  await page.getByRole('button', { name: 'New garage' }).click();
  await expect(page.getByRole('heading', { name: 'Set up your garage' })).toBeVisible();

  await page.reload();
  await expect(page.getByRole('heading', { name: 'Set up your garage' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Expand sidebar' })).toBeVisible();
  await expect(page.locator('html')).toHaveClass(/dark/);

  await page.getByRole('button', { name: 'Busy garage', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Vehicles in the workshop' })).toBeVisible();
});

test('every sidebar link opens a page with a heading', async ({ page }) => {
  const nav = page.getByRole('navigation', { name: 'Main' });
  const links = await nav
    .getByRole('link')
    .evaluateAll((all) =>
      all.map((a) => ({ name: a.textContent!, href: a.getAttribute('href')! })),
    );
  expect(links).toHaveLength(13);
  for (const { name, href } of links) {
    await nav.getByRole('link', { name, exact: true }).click();
    await expect(page).toHaveURL(new RegExp(`${href}$`));
    await expect(page.getByRole('heading', { level: 1, name, exact: true })).toBeVisible();
  }
});

test('keeps the live system status screen', async ({ page }) => {
  await page.goto('/system-status');
  await expect(page.getByRole('heading', { name: 'Services', level: 2 })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Check again' })).toBeVisible();
});

for (const width of [360, 390, 768, 1024, 1366, 1440, 1920]) {
  test(`no sideways scrolling at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    for (const path of ['/dashboard', '/job-cards', '/inventory', '/settings', '/system-status']) {
      await page.goto(path);
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
      const extra = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
      expect(extra, path).toBeLessThanOrEqual(0);
    }
  });
}

test('mobile menu opens, navigates and closes', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole('button', { name: 'Open menu' }).click();
  await page.getByRole('dialog').getByRole('link', { name: 'Job cards' }).click();
  await expect(page).toHaveURL(/job-cards$/);
  await expect(page.getByRole('dialog')).toBeHidden();
});
