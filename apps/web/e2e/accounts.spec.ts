import { expect, type Browser, type BrowserContext, type Page } from '@playwright/test';
import { expectNoSidewaysScroll, test, watchErrors } from './fixtures';

// Real accounts against the real API and a throwaway PostgreSQL database. The tests share the
// garages they create, so they run in order.
test.describe.configure({ mode: 'serial' });

const PASSWORD = 'correct-horse-9';
const OWNER = 'owner@coastal.example';
const MECHANIC = 'mechanic@coastal.example';
const OTHER = 'owner@udupi.example';
let coastalId = '';

const nav = (page: Page) => page.getByRole('navigation', { name: 'Main' });

async function fillRegistration(page: Page, name: string, email?: string) {
  await page.getByLabel('Full name').fill(name);
  if (email) await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password', { exact: true }).fill(PASSWORD);
  await page.getByLabel('Confirm password').fill(PASSWORD);
  await page.getByRole('button', { name: 'Create account' }).click();
}

async function signIn(page: Page, email: string, password = PASSWORD) {
  await page.goto('/login');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Sign in' }).click();
}

async function fillGarage(page: Page, name: string, city: string) {
  await page.getByLabel('Garage name').fill(name);
  await page.getByLabel('Type of garage').selectOption('two_wheeler');
  await page.getByLabel('Contact mobile number').fill('90000 12345');
  await page.getByRole('button', { name: 'Continue' }).click();
  await page.getByLabel('Address').fill('12 Hill Road, Kadri');
  await page.getByLabel('City').fill(city);
  await page.getByLabel('PIN code').fill('575001');
  await page.getByLabel('State').selectOption('Karnataka');
  await page.getByRole('button', { name: 'Continue' }).click();
}

/** The newest link "emailed" to an address, read from the development preview. */
async function emailedLink(page: Page, to: string) {
  const response = await page.request.get('/api/v1/dev/emails');
  const { data } = (await response.json()) as { data: { to: string; link: string }[] };
  return data.find((mail) => mail.to === to)!.link;
}

/** A second person with their own cookies. */
async function newPerson(browser: Browser, errors: string[]): Promise<[BrowserContext, Page]> {
  const context = await browser.newContext({ baseURL: 'http://localhost:3000' });
  const page = await context.newPage();
  watchErrors(page, errors);
  return [context, page];
}

test('sends signed-out visitors to sign in', async ({ page }) => {
  for (const path of ['/', '/dashboard', '/team', '/settings', '/invoices', '/onboarding']) {
    await page.goto(path);
    await expect(page, path).toHaveURL(/\/login$/);
  }
  await expect(page.getByRole('heading', { name: 'Sign in' })).toBeVisible();
});

test('registers, resumes onboarding after a reload and creates one garage', async ({ page }) => {
  await page.goto('/register');
  await page.getByRole('button', { name: 'Create account' }).click();
  await expect(page.getByText('Enter at least 2 characters')).toBeVisible();
  await page.getByLabel('Password', { exact: true }).fill('abc');
  await page.getByRole('button', { name: 'Show password' }).first().click();
  await expect(page.getByLabel('Password', { exact: true })).toHaveAttribute('type', 'text');

  await fillRegistration(page, 'Rajesh Uchil', OWNER);
  await expect(page).toHaveURL(/\/onboarding$/);

  await page.getByRole('button', { name: 'Continue' }).click();
  await expect(page.getByText('Choose the type of garage')).toBeVisible();
  await page.getByLabel('Garage name').fill('Coastal Motors');
  await page.reload();
  await expect(page.getByLabel('Garage name')).toHaveValue('Coastal Motors');

  await fillGarage(page, 'Coastal Motors', 'Mangalore');
  await expect(page.getByRole('definition').first()).toHaveText('Coastal Motors');
  await page.getByRole('button', { name: 'Create garage' }).dblclick();

  await expect(page).toHaveURL(/\/dashboard$/);
  await expect(page.getByRole('heading', { name: 'Set up your garage' })).toBeVisible();
  await expect(page.getByText('Garage profile saved')).toBeVisible();
  await expect(page.getByText('Demo data')).toHaveCount(0);
  await expect(page.getByRole('main')).not.toContainText('₹');
  await expect(page.locator('aside')).toContainText('Mangalore, Karnataka');
  await expect(page.locator('aside')).toContainText('Rajesh Uchil');

  const me = await (await page.request.get('/api/v1/me')).json();
  expect(me.data.memberships).toHaveLength(1);
  coastalId = me.data.activeGarageId;

  await page.reload();
  await expect(page).toHaveURL(/\/dashboard$/);
});

test('saves profile and garage changes, and warns before losing them', async ({ page }) => {
  await signIn(page, OWNER);
  await expect(page).toHaveURL(/\/dashboard$/);
  await nav(page).getByRole('link', { name: 'Settings' }).click();

  await page.getByLabel('Full name').fill('Rajesh K Uchil');
  await page.getByRole('button', { name: 'Save name' }).click();
  await expect(page.getByText('Your name was saved')).toBeVisible();

  await expect(page.getByLabel('City')).toHaveValue('Mangalore');
  await page.getByLabel('City').fill('Surathkal');
  page.once('dialog', (dialog) => void dialog.dismiss());
  await nav(page).getByRole('link', { name: 'Team' }).click();
  await expect(page).toHaveURL(/\/settings$/);
  await page.getByRole('button', { name: 'Save garage details' }).click();
  await expect(page.getByText('Garage details saved')).toBeVisible();

  await page.reload();
  await expect(page.getByLabel('City')).toHaveValue('Surathkal');
  await expect(page.getByLabel('Full name')).toHaveValue('Rajesh K Uchil');
  await expect(page.locator('aside')).toContainText('Surathkal, Karnataka');
});

test('invites a mechanic, who sees less, and is then removed', async ({
  page,
  browser,
  consoleErrors,
}) => {
  await signIn(page, OWNER);
  await page.getByRole('heading', { name: 'Set up your garage' }).waitFor();
  await page.goto('/team');
  await page.getByLabel('Email').fill(MECHANIC);
  await page.getByRole('button', { name: 'Send invitation' }).click();
  await expect(
    page.getByRole('button', { name: `Cancel invitation for ${MECHANIC}` }),
  ).toBeVisible();

  const [context, mechanic] = await newPerson(browser, consoleErrors);
  await mechanic.goto(await emailedLink(page, MECHANIC));
  await expect(mechanic.getByRole('heading', { name: 'Join Coastal Motors' })).toBeVisible();
  await mechanic.getByRole('link', { name: 'Create an account' }).click();
  await expect(mechanic.getByLabel('Email')).toHaveValue(MECHANIC);
  await fillRegistration(mechanic, 'Imran Sheikh');
  await mechanic.getByRole('button', { name: 'Join Coastal Motors' }).click();

  await expect(mechanic.getByText('No work assigned to you yet')).toBeVisible();
  await expect(nav(mechanic).getByRole('link', { name: 'Job cards' })).toBeVisible();
  for (const name of ['Team', 'Invoices', 'Payments', 'Reports', 'Customers', 'Vehicles']) {
    await expect(nav(mechanic).getByRole('link', { name }), name).toHaveCount(0);
  }
  await expect(mechanic.getByRole('button', { name: 'Create new' })).toHaveCount(0);
  for (const path of ['/team', '/invoices', '/reports', '/customers', '/vehicles/new']) {
    await mechanic.goto(path);
    await expect(mechanic.getByText('You do not have access to this page')).toBeVisible();
  }
  await mechanic.goto('/settings');
  await expect(mechanic.getByText('Only the owner can change these.')).toBeVisible();
  const refused = await mechanic.request.get(`/api/v1/garages/${coastalId}/team`);
  expect(refused.status()).toBe(403);

  await page.reload();
  await page.getByRole('button', { name: 'Remove Imran Sheikh' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Remove' }).click();
  await expect(page.getByText('Imran Sheikh was removed')).toBeVisible();

  await mechanic.goto('/dashboard');
  await expect(mechanic).toHaveURL(/\/onboarding$/);
  await context.close();
});

test('keeps a second garage completely separate', async ({ page }) => {
  await page.goto('/register');
  await fillRegistration(page, 'Priya Rao', OTHER);
  await fillGarage(page, 'Udupi Auto Works', 'Udupi');
  await page.getByRole('button', { name: 'Create garage' }).click();
  await expect(page.locator('aside')).toContainText('Udupi Auto Works');
  await expect(page.locator('body')).not.toContainText('Coastal');

  for (const path of ['', '/team', '/activity']) {
    const response = await page.request.get(`/api/v1/garages/${coastalId}${path}`);
    expect(response.status(), path).toBe(404);
    expect(await response.text()).not.toContain('Coastal');
  }
});

test('adds a second garage and switches between them', async ({ page }) => {
  await signIn(page, OTHER);
  await page.getByRole('button', { name: 'Account menu' }).click();
  await page.getByRole('menuitem', { name: 'Add another garage' }).click();
  await fillGarage(page, 'Manipal Two Wheelers', 'Manipal');
  await page.getByRole('button', { name: 'Create garage' }).click();
  await expect(page.locator('aside')).toContainText('Manipal Two Wheelers');

  await page.goto('/team');
  await expect(page.getByText('1 with access')).toBeVisible();
  await page.getByRole('button', { name: 'Account menu' }).click();
  await page.getByRole('menuitem', { name: 'Udupi Auto Works' }).click();
  await expect(page).toHaveURL(/\/dashboard$/);
  await expect(page.locator('aside')).toContainText('Udupi Auto Works');
  await expect(page.locator('body')).not.toContainText('Manipal Two Wheelers');
});

test('signs out so that Back shows nothing private, then signs in again', async ({ page }) => {
  await signIn(page, OWNER);
  await expect(page).toHaveURL(/\/dashboard$/);
  await page.getByRole('button', { name: 'Account menu' }).click();
  await page.getByRole('menuitem', { name: 'Sign out' }).click();
  await expect(page).toHaveURL(/\/login$/);

  await page.goBack();
  await expect(page.locator('body')).not.toContainText('Coastal Motors');
  await page.goto('/dashboard');
  await expect(page).toHaveURL(/\/login$/);

  await signIn(page, OWNER, 'not-the-password');
  await expect(page.getByRole('alert').first()).toContainText('not correct');
  await signIn(page, OWNER);
  await expect(page).toHaveURL(/\/dashboard$/);
});

test('recovers a forgotten password', async ({ page }) => {
  await page.goto('/login');
  await page.getByRole('link', { name: 'Forgot password?' }).click();
  await expect(page.getByRole('heading', { name: 'Reset your password' })).toBeVisible();
  await page.getByLabel('Email').fill(OWNER);
  await page.getByRole('button', { name: 'Send reset link' }).click();
  await expect(page.getByRole('status')).toContainText('a link is on its way');

  const link = await emailedLink(page, OWNER);
  await page.goto(link);
  await page.getByLabel('New password', { exact: true }).fill('a-new-long-password');
  await page.getByLabel('Confirm new password').fill('a-new-long-password');
  await page.getByRole('button', { name: 'Change password' }).click();
  await expect(page.getByRole('status')).toContainText('password was changed');

  await signIn(page, OWNER, 'a-new-long-password');
  await expect(page).toHaveURL(/\/dashboard$/);
});

test('keeps the demo apart from the real garage', async ({ page }) => {
  await signIn(page, OTHER);
  await expect(page).toHaveURL(/\/dashboard$/);
  await page.goto('/demo');
  await expect(page.getByText('Demo data', { exact: true })).toBeVisible();
  await expect(page.locator('aside')).toContainText('Coastal Motors');
  await expect(page.locator('body')).not.toContainText('Udupi');

  await page.getByRole('link', { name: 'Exit demo' }).click();
  await expect(page.locator('aside')).toContainText('Udupi');
  await expect(page.getByText('Demo data')).toHaveCount(0);
});

test('shows live service status', async ({ page }) => {
  await page.goto('/system-status');
  await expect(page.getByRole('heading', { name: 'Services', level: 2 })).toBeVisible();
  await expect(page.getByRole('listitem').filter({ hasText: 'Database' })).toContainText(
    'Connected',
  );
});

for (const [width, scheme] of [
  [360, 'light'],
  [390, 'dark'],
  [768, 'light'],
  [1366, 'dark'],
] as const) {
  test(`account screens fit at ${width}px in ${scheme} mode`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await page.emulateMedia({ colorScheme: scheme });
    for (const path of ['/login', '/register', '/forgot-password', '/reset-password?token=x']) {
      await page.goto(path);
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
      await expectNoSidewaysScroll(page);
    }
    await signIn(page, OTHER);
    await expect(page).toHaveURL(/\/dashboard$/);
    for (const path of ['/dashboard', '/team', '/settings', '/onboarding?add=1', '/dev/emails']) {
      await page.goto(path);
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
      await page.waitForLoadState('networkidle');
      await expectNoSidewaysScroll(page);
    }
  });
}
