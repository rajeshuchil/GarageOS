import { expect, type Browser, type BrowserContext, type Page } from '@playwright/test';
import { expectNoSidewaysScroll, test, watchErrors } from './fixtures';

// One visit from arrival to delivery, against the real API and a throwaway database. The tests
// share one garage, so they run in order.
test.describe.configure({ mode: 'serial' });

const PASSWORD = 'correct-horse-9';
const OWNER = 'jobs@coastal.example';
const IMRAN = 'imran@coastal.example';
let jobUrl = '';

const main = (page: Page) => page.getByRole('main');
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });

async function signIn(page: Page, email: string) {
  await page.goto('/login');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password', { exact: true }).fill(PASSWORD);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page).toHaveURL(/\/dashboard$/);
}

async function register(page: Page, name: string, email?: string) {
  await page.getByLabel('Full name').fill(name);
  if (email) await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password', { exact: true }).fill(PASSWORD);
  await page.getByLabel('Confirm password').fill(PASSWORD);
  await page.getByRole('button', { name: 'Create account' }).click();
}

async function asImran(browser: Browser, errors: string[]): Promise<[BrowserContext, Page]> {
  const context = await browser.newContext({
    baseURL: 'http://localhost:3000',
    viewport: { width: 390, height: 844 },
    hasTouch: true,
  });
  const page = await context.newPage();
  watchErrors(page, errors);
  return [context, page];
}

test('sets up the garage and invites the mechanic', async ({ page, browser, consoleErrors }) => {
  await page.goto('/register');
  await register(page, 'Ravi Shetty', OWNER);
  await page.getByLabel('Garage name').fill('Coastal Motors');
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

  await page.goto('/team');
  await page.getByLabel('Email').fill(IMRAN);
  await page.getByRole('button', { name: 'Send invitation' }).click();
  await expect(button(page, `Cancel invitation for ${IMRAN}`)).toBeVisible();
  const { data } = await (await page.request.get('/api/v1/dev/emails')).json();
  const link = data.find((mail: { to: string }) => mail.to === IMRAN).link as string;

  const [context, imran] = await asImran(browser, consoleErrors);
  await imran.goto(link);
  await imran.getByRole('link', { name: 'Create an account' }).click();
  await register(imran, 'Imran');
  await imran.getByRole('button', { name: 'Join Coastal Motors' }).click();
  await expect(imran.getByText('No work assigned to you yet')).toBeVisible();
  await context.close();
});

test('registers a walk-in from the new job card and assigns it', async ({ page }) => {
  await signIn(page, OWNER);
  await page.goto('/job-cards');
  await expect(main(page)).toContainText('No job cards yet');
  await main(page).getByRole('link', { name: 'New job card' }).first().click();
  await button(page, 'Create job card').click();
  await expect(page.getByText('Choose a vehicle')).toBeVisible();

  await page.getByRole('link', { name: 'Register the vehicle' }).click();
  await page.getByLabel('Registration number').fill('KA19AB1234');
  await page.getByLabel('Manufacturer').fill('Honda');
  await page.getByLabel('Model', { exact: true }).fill('Activa 6G');
  await page.getByLabel('Vehicle type').selectOption('scooter');
  await page.getByRole('button', { name: 'New customer' }).click();
  await page.getByLabel('Customer name').fill('Arjun Shetty');
  await page.getByLabel('Phone number').fill('9845012345');
  await page.getByRole('button', { name: 'Save vehicle' }).click();

  await expect(page).toHaveURL(/\/job-cards\/new\?vehicleId=/);
  await expect(main(page)).toContainText('Arjun Shetty');
  await page
    .getByLabel('Customer complaints')
    .fill('Difficulty starting in the morning. Front brake noise. Engine oil change.');
  await page.getByLabel('Odometer reading in km').fill('25100');
  const tomorrow = new Date(Date.now() + (24 + 5.5) * 3600_000).toISOString().slice(0, 10);
  await page.getByLabel('Expected delivery').fill(`${tomorrow}T17:30`);
  await page.getByLabel('Needs the customer’s approval').check();
  await page.getByLabel('Mechanic').selectOption({ label: 'Imran' });
  await page
    .getByLabel('Repair tasks (optional)')
    .fill('Replace engine oil\nInspect front brake assembly\nCheck battery condition');
  await button(page, 'Create job card').dblclick();

  await expect(page.getByRole('heading', { name: 'JOB-000001' })).toBeVisible();
  jobUrl = new URL(page.url()).pathname;
  await expect(main(page)).toContainText('25,100 km');
  await expect(main(page)).toContainText('5:30 pm');

  // A second card for the same vehicle is refused, with a way to the first.
  await page.goto('/job-cards/new');
  await page.getByLabel('Find the vehicle').fill('ka19ab');
  await page.getByRole('button', { name: /KA 19 AB 1234/ }).click();
  await expect(page.getByRole('link', { name: 'Open JOB-000001' })).toBeVisible();
});

test('lets the mechanic inspect on a phone, without customer details', async ({
  browser,
  consoleErrors,
}) => {
  const [context, imran] = await asImran(browser, consoleErrors);
  await signIn(imran, IMRAN);
  await expect(imran.getByRole('heading', { name: 'My work' })).toBeVisible();
  await expectNoSidewaysScroll(imran);
  await main(imran)
    .getByRole('link', { name: /JOB-000001/ })
    .first()
    .click();
  await expect(main(imran)).toContainText('Front brake noise');
  await expect(main(imran)).not.toContainText('Arjun');
  await expect(main(imran)).not.toContainText('9845012345');

  await button(imran, 'Start inspection').click();
  await imran
    .getByRole('textbox', { name: 'Inspection findings' })
    .fill('Front brake shoes worn. Battery needs checking.');
  await button(imran, 'Save findings').click();
  await expect(imran.getByText('Findings saved')).toBeVisible();
  await expect(button(imran, 'Start repair')).toBeDisabled();
  await button(imran, 'Ask for approval').click();
  await expect(button(imran, 'Start repair')).toBeDisabled();
  await expect(button(imran, 'Record approval')).toHaveCount(0);
  await expectNoSidewaysScroll(imran);
  await context.close();
});

test('records approval, then the mechanic finishes the work', async ({
  page,
  browser,
  consoleErrors,
}) => {
  await signIn(page, OWNER);
  await page.goto(jobUrl);
  await page.getByLabel('Who approved what').fill('Arjun agreed to brake shoes and oil');
  await button(page, 'Record approval').click();
  await expect(main(page)).toContainText('Recorded manually: Phone call');

  const [context, imran] = await asImran(browser, consoleErrors);
  await signIn(imran, IMRAN);
  await imran.goto(jobUrl);
  await button(imran, 'Start repair').click();
  await expect(button(imran, 'Send to quality check')).toBeDisabled();
  await imran.getByRole('textbox', { name: 'New task' }).fill('General inspection');
  await button(imran, 'Add task').click();
  for (const task of ['Replace engine oil', 'Inspect front brake assembly', 'General inspection']) {
    await button(imran, `Complete ${task}`).click();
    await expect(button(imran, `Complete ${task}`)).toHaveCount(0);
  }
  await button(imran, 'Skip').click();
  await imran.getByLabel('Why is it not needed?').fill('Battery replaced last month');
  await button(imran, 'Skip task').click();
  await imran.getByRole('textbox', { name: 'Work note' }).fill('Road tested, brake quiet');
  await button(imran, 'Add note').click();
  await button(imran, 'Send to quality check').click();
  await expect(main(imran).getByText('Quality check').first()).toBeVisible();
  await expect(button(imran, 'Pass quality check')).toHaveCount(0);
  await context.close();
});

test('moves cards on the board, by drag and by menu, and they stay moved', async ({ page }) => {
  await signIn(page, OWNER);
  await page.goto('/job-cards');
  const column = (name: string) => page.getByRole('region', { name, exact: true });
  const card = (name: string) => column(name).getByRole('article', { name: /JOB-000001/ });
  await expect(card('Quality check')).toBeVisible();

  // A column that is not allowed: the card stays where it was.
  const drag = async (to: string) => {
    const from = await page.getByRole('button', { name: 'Drag JOB-000001' }).boundingBox();
    const target = await column(to).boundingBox();
    await page.mouse.move(from!.x + 5, from!.y + 5);
    await page.mouse.down();
    await page.mouse.move(target!.x + target!.width / 2, target!.y + 120, { steps: 8 });
    await page.mouse.up();
  };
  await drag('Received');
  await expect(page.getByText('cannot go straight to Received')).toBeVisible();
  await expect(card('Quality check')).toBeVisible();

  await drag('Ready for delivery');
  await expect(card('Ready for delivery')).toBeVisible();
  await page.reload();
  await expect(card('Ready for delivery')).toBeVisible();

  // The keyboard way, through the menu, with a reason.
  await page.getByRole('button', { name: 'Move JOB-000001' }).press('Enter');
  await page.getByRole('menuitem', { name: 'Check again' }).press('Enter');
  await page.getByLabel('Reason').fill('Recheck the headlamp');
  await page.getByRole('dialog').getByRole('button', { name: 'Check again' }).click();
  await expect(card('Quality check')).toBeVisible();
  await page.getByRole('button', { name: 'Move JOB-000001' }).click();
  await page.getByRole('menuitem', { name: 'Pass quality check' }).click();
  await expect(card('Ready for delivery')).toBeVisible();
});

test('delivers, and shows the visit in history, search and the dashboard', async ({ page }) => {
  await signIn(page, OWNER);
  await page.goto('/job-cards?view=table');
  await expect(main(page).getByRole('row', { name: /JOB-000001/ })).toContainText('Arjun Shetty');
  await page.getByRole('searchbox').fill('nobody');
  await expect(main(page)).toContainText('No job card matches');
  await page.getByRole('searchbox').fill('arjun');
  await main(page)
    .getByRole('row', { name: /JOB-000001/ })
    .getByText('Arjun Shetty')
    .click();

  await button(page, 'Record delivery').click();
  await page.getByRole('dialog').getByRole('button', { name: 'Record delivery' }).click();
  await expect(main(page).getByText('Delivered').first()).toBeVisible();
  await expect(button(page, 'Edit details')).toHaveCount(0);
  await expect(main(page)).toContainText('Arjun agreed to brake shoes and oil');

  await main(page).getByRole('link', { name: 'Open record' }).click();
  await expect(main(page)).toContainText('Done: Replace engine oil');
  await expect(main(page)).toContainText('Front brake shoes worn');

  await page.keyboard.press('Control+k');
  await page.getByRole('dialog').getByRole('combobox').fill('JOB-000001');
  await expect(page.getByRole('option', { name: /JOB-000001/ })).toBeVisible();
  await page.keyboard.press('Escape');

  await page.goto('/dashboard');
  const tile = (label: string) =>
    main(page).getByRole('listitem').filter({ hasText: label }).first();
  await expect(tile('Delivered today')).toContainText('1');
  await expect(tile('Received today')).toContainText('1');
  await expect(main(page)).not.toContainText('₹');

  await page.goto('/demo/job-cards');
  await expect(main(page)).not.toContainText('JOB-000001');
});

for (const [width, scheme] of [
  [390, 'light'],
  [768, 'dark'],
  [1366, 'light'],
  [1440, 'dark'],
] as const) {
  test(`job screens fit at ${width}px in ${scheme} mode`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await page.emulateMedia({ colorScheme: scheme });
    await signIn(page, OWNER);
    for (const path of [
      '/dashboard',
      '/job-cards?view=board',
      '/job-cards?view=table',
      '/job-cards/new',
      jobUrl,
    ]) {
      await page.goto(path);
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
      await page.waitForLoadState('networkidle');
      await expectNoSidewaysScroll(page);
    }
  });
}
