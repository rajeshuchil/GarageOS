import { expect, type Page } from '@playwright/test';
import { expectNoSidewaysScroll, test } from './fixtures';

// Customers and vehicles against the real API and a throwaway database. The tests share one
// garage, so they run in order.
test.describe.configure({ mode: 'serial' });

const PASSWORD = 'correct-horse-9';
const OWNER = 'records@coastal.example';
let vehicleUrl = '';

const main = (page: Page) => page.getByRole('main');

async function signIn(page: Page) {
  await page.goto('/login');
  await page.getByLabel('Email').fill(OWNER);
  await page.getByLabel('Password', { exact: true }).fill(PASSWORD);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page).toHaveURL(/\/dashboard$/);
}

test('sets up a garage whose dashboard starts empty', async ({ page }) => {
  await page.goto('/register');
  await page.getByLabel('Full name').fill('Ravi Shetty');
  await page.getByLabel('Email').fill(OWNER);
  await page.getByLabel('Password', { exact: true }).fill(PASSWORD);
  await page.getByLabel('Confirm password').fill(PASSWORD);
  await page.getByRole('button', { name: 'Create account' }).click();
  await page.getByLabel('Garage name').fill('Records Motors');
  await page.getByLabel('Type of garage').selectOption('two_wheeler');
  await page.getByLabel('Contact mobile number').fill('9000012345');
  await page.getByRole('button', { name: 'Continue' }).click();
  await page.getByLabel('Address').fill('12 Hill Road, Kadri');
  await page.getByLabel('City').fill('Mangalore');
  await page.getByLabel('PIN code').fill('575001');
  await page.getByLabel('State').selectOption('Karnataka');
  await page.getByRole('button', { name: 'Continue' }).click();
  await page.getByRole('button', { name: 'Create garage' }).click();
  await expect(page.getByRole('heading', { name: 'Set up your garage' })).toBeVisible();
  await expect(main(page).getByRole('link', { name: 'Add customer' })).toBeVisible();
});

test('adds a customer and then their vehicle', async ({ page }) => {
  await signIn(page);
  await page.getByRole('link', { name: 'Add customer' }).click();
  await page.getByRole('button', { name: 'Save customer' }).click();
  await expect(page.getByText('Enter at least 2 characters')).toBeVisible();
  await page.getByLabel('Customer name').fill('Rajesh Uchil');
  await page.getByLabel('Phone number').fill('90000 54321');
  await page.getByRole('button', { name: 'Save and add vehicle' }).click();

  await expect(page).toHaveURL(/\/vehicles\/new\?customerId=/);
  await expect(main(page)).toContainText('Rajesh Uchil');
  await page.getByLabel('Registration number').fill('ka19ab1234');
  await page.getByLabel('Manufacturer').fill('Honda');
  await page.getByLabel('Model', { exact: true }).fill('Activa 6G');
  await page.getByLabel('Vehicle type').selectOption('scooter');
  await page.getByLabel('Odometer reading in km (optional)').fill('24500');
  await page.getByRole('button', { name: 'Save vehicle' }).dblclick();

  await expect(page.getByRole('heading', { name: 'Honda Activa 6G' })).toBeVisible();
  await expect(main(page)).toContainText('KA 19 AB 1234');
  await expect(main(page)).toContainText('24,500 km');
  vehicleUrl = page.url();
  await page.reload();
  await expect(main(page)).toContainText('24,500 km');
});

test('registers a second vehicle, finding the customer by phone', async ({ page }) => {
  await signIn(page);
  await page.goto('/vehicles/new');
  await page.getByLabel('Registration number').fill('KA 19 CD 5678');
  await page.getByLabel('Manufacturer').fill('TVS');
  await page.getByLabel('Model', { exact: true }).fill('Jupiter');
  await page.getByLabel('Vehicle type').selectOption('scooter');
  await page.getByLabel('Find the customer').fill('54321');
  await page.getByRole('button', { name: /Rajesh Uchil/ }).click();
  await page.getByRole('button', { name: 'Save vehicle' }).click();
  await expect(page.getByRole('heading', { name: 'TVS Jupiter' })).toBeVisible();

  await main(page)
    .getByRole('link', { name: /Rajesh Uchil/ })
    .click();
  await expect(main(page).getByRole('link', { name: /KA 19 AB 1234/ })).toBeVisible();
  await expect(main(page).getByRole('link', { name: /KA 19 CD 5678/ })).toBeVisible();
});

test('registers a walk-in on one screen and warns about a repeated plate', async ({ page }) => {
  await signIn(page);
  await page.goto('/vehicles/new');
  await page.getByLabel('Registration number').fill('KA-19-AB-1234');
  await expect(page.getByText('Already registered')).toBeVisible();
  await page.getByLabel('Manufacturer').fill('Hero');
  await page.getByLabel('Model', { exact: true }).fill('Splendor');
  await page.getByLabel('Vehicle type').selectOption('motorcycle');
  await page.getByRole('button', { name: 'New customer' }).click();
  await page.getByLabel('Customer name').fill('Anita Rao');
  await page.getByLabel('Phone number').fill('9845011111');
  await page.getByRole('button', { name: 'Save vehicle' }).click();
  await expect(page.getByRole('alert').first()).toContainText('already in your garage');

  // Nothing was half-saved: fixing the plate creates both.
  await page.getByLabel('Registration number').fill('KA19EF9012');
  await page.getByRole('button', { name: 'Save vehicle' }).click();
  await expect(page.getByRole('heading', { name: 'Hero Splendor' })).toBeVisible();
  await page.goto('/customers?');
  await expect(main(page)).toContainText('2 customers');
});

test('edits, searches and keeps the data after signing out', async ({ page }) => {
  await signIn(page);
  await page.goto('/customers');
  await page.getByRole('searchbox').fill('98450');
  await expect(main(page)).toContainText('1 customer found');
  await page.getByRole('link', { name: /Anita Rao/ }).click();
  await page.getByRole('link', { name: 'Edit', exact: true }).click();
  await page.getByText('Additional details').click();
  await page.getByLabel('City').fill('Udupi');
  await page.getByRole('button', { name: 'Save changes' }).click();
  await expect(main(page)).toContainText('Udupi');

  await page.goto(vehicleUrl);
  await page.getByRole('link', { name: 'Edit vehicle' }).click();
  await page.getByText('Additional details').click();
  await page.getByLabel('Colour').fill('Grey');
  await page.getByRole('button', { name: 'Save changes' }).click();
  await expect(main(page)).toContainText('Grey');

  await page.goto('/vehicles');
  await page.getByRole('searchbox').fill('ka 19 ab 1234');
  await expect(main(page)).toContainText('1 vehicle found');

  await page.getByRole('button', { name: 'Account menu' }).click();
  await page.getByRole('menuitem', { name: 'Sign out' }).click();
  await expect(page).toHaveURL(/\/login$/);
  await signIn(page);
  await page.goto(vehicleUrl);
  await expect(main(page)).toContainText('Grey');

  await page.keyboard.press('Control+k');
  const search = page.getByRole('dialog');
  await search.getByRole('combobox').fill('90000 54321');
  await expect(search.getByRole('option', { name: /Rajesh Uchil/ }).first()).toBeVisible();
  await search.getByRole('combobox').fill('ka19cd');
  await search.getByRole('option', { name: /TVS Jupiter/ }).click();
  await expect(page.getByRole('heading', { name: 'TVS Jupiter' })).toBeVisible();
});

test('records readings, refuses a lower one and corrects a mistake', async ({ page }) => {
  await signIn(page);
  await page.goto(vehicleUrl);
  const add = async (km: string) => {
    await page.getByRole('button', { name: 'Add reading' }).click();
    await page.getByLabel('Reading in km').fill(km);
    await page.getByRole('button', { name: 'Save reading' }).click();
  };
  await add('100');
  await expect(page.getByRole('dialog').getByRole('alert')).toContainText('lower than');
  await page.keyboard.press('Escape');
  await add('99000');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await page.getByRole('button', { name: 'Mark 99,000 km as wrong' }).click();
  await page.getByLabel('What was wrong?').fill('Typed wrongly');
  await page.getByRole('button', { name: 'Mark as wrong' }).click();
  await expect(main(page)).toContainText('Marked wrong: Typed wrongly');
  await add('25100');
  await expect(main(page).getByRole('heading', { name: 'Honda Activa 6G' })).toBeVisible();
  await expect(main(page)).toContainText('25,100 km');
});

test('archives and restores, and the dashboard follows', async ({ page }) => {
  await signIn(page);
  const vehicles = () => main(page).getByRole('link', { name: /active vehicle/ });
  await expect(vehicles()).toContainText('3');

  await page.goto(vehicleUrl);
  await page.getByRole('button', { name: 'Archive' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Archive' }).click();
  await expect(page.getByRole('button', { name: 'Restore' })).toBeVisible();
  await page.getByRole('link', { name: 'Dashboard' }).click();
  await expect(vehicles()).toContainText('2');

  await page.goto('/vehicles');
  await page.getByRole('button', { name: 'archived' }).click();
  await page.getByRole('button', { name: 'Actions for KA 19 AB 1234' }).click();
  await page.getByRole('menuitem', { name: 'Restore' }).click();
  await expect(main(page)).toContainText('No archived vehicles');
  await page.getByRole('link', { name: 'Dashboard' }).click();
  await expect(vehicles()).toContainText('3');
});

test('shows none of one garage’s records after switching to another', async ({ page }) => {
  await signIn(page);
  await page.goto('/onboarding?add=1');
  await page.getByLabel('Garage name').fill('Second Branch');
  await page.getByLabel('Type of garage').selectOption('car');
  await page.getByLabel('Contact mobile number').fill('9000099999');
  await page.getByRole('button', { name: 'Continue' }).click();
  await page.getByLabel('Address').fill('4 Temple Street');
  await page.getByLabel('City').fill('Udupi');
  await page.getByLabel('PIN code').fill('576101');
  await page.getByLabel('State').selectOption('Karnataka');
  await page.getByRole('button', { name: 'Continue' }).click();
  await page.getByRole('button', { name: 'Create garage' }).click();
  await expect(page.locator('aside')).toContainText('Second Branch');
  await expect(main(page)).not.toContainText('Rajesh Uchil');

  await page.goto('/customers');
  await expect(main(page)).toContainText('Add your first customer');
  await page.goto(vehicleUrl);
  await expect(main(page)).toContainText('This vehicle was not found');

  await page.getByRole('button', { name: 'Account menu' }).click();
  await page.getByRole('menuitem', { name: 'Records Motors' }).click();
  await expect(page.locator('aside')).toContainText('Records Motors');
  await expect(main(page)).toContainText('Rajesh Uchil');
});

test('keeps real records out of the demo', async ({ page }) => {
  await signIn(page);
  await page.goto('/demo/dashboard');
  await page.keyboard.press('Control+k');
  await page.getByRole('dialog').getByRole('combobox').fill('KA19AB1234');
  await expect(page.getByRole('dialog')).not.toContainText('Activa 6G · Rajesh Uchil');
  await page.goto('/demo/customers');
  await expect(main(page)).not.toContainText('Anita Rao');
});

for (const [width, scheme] of [
  [390, 'light'],
  [768, 'dark'],
  [1366, 'light'],
  [1440, 'dark'],
] as const) {
  test(`record screens fit at ${width}px in ${scheme} mode`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await page.emulateMedia({ colorScheme: scheme });
    await signIn(page);
    for (const path of [
      '/dashboard',
      '/customers',
      '/customers/new',
      '/vehicles',
      '/vehicles/new',
      new URL(vehicleUrl).pathname,
    ]) {
      await page.goto(path);
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
      await page.waitForLoadState('networkidle');
      await expectNoSidewaysScroll(page);
    }
  });
}
