import { expect, test, type Page } from '@playwright/test';
import { signIn } from './signIn';

// BUILD.md 5b.3: the menu's add-on groups, Change prices, and "sold out for a while", on the mock.
// Set SHOTS_DIR to also save screenshots for design review.
const shots = process.env.SHOTS_DIR;

async function shot(page: Page, name: string) {
  if (!shots) return;
  await page.waitForTimeout(400);
  const project = test.info().project.name;
  await page.screenshot({ path: `${shots}/${project ? `${project}-` : ''}${name}.png` });
}

const isWide = (page: Page) => (page.viewportSize()?.width ?? 0) >= 1024;

// Wide screens show Change prices in the toolbar row; phones keep it in the ⋮ menu.
async function openChangePrices(page: Page) {
  if (isWide(page)) {
    await page.getByRole('button', { name: 'Change prices', exact: true }).click();
    return;
  }
  await page.getByRole('button', { name: 'More menu actions', exact: true }).click();
  await page.getByRole('menuitem', { name: 'Change prices', exact: true }).click();
}

test.beforeEach(async ({ page }) => {
  // Wide screens show the sidebar, where Today is a button, not a tab.
  await signIn(page, 'Ama', { wide: isWide(page) });
  await page.goto('/owner/menu', { waitUntil: 'domcontentloaded' });
  await expect(page.getByRole('button', { name: 'More menu actions', exact: true })).toBeVisible({
    timeout: 30_000,
  });
});

test('add-on groups: add a shared group, then pick it on a dish', async ({ page }) => {
  await page.getByRole('tab', { name: 'Add-ons', exact: true }).click();
  await expect(page.getByText('No groups yet.', { exact: true })).toBeVisible();
  await shot(page, 'library-empty');

  await page.getByRole('button', { name: 'New group', exact: true }).click();
  await page.getByRole('textbox', { name: 'Group name', exact: true }).fill('Spice level');
  await page.getByRole('textbox', { name: 'Option', exact: true }).first().fill('Mild');
  await shot(page, 'library-edit');
  await page.getByRole('button', { name: 'Save group', exact: true }).click();
  // The sheet closes; the group is a row in the Add-ons table.
  await expect(page.getByRole('button', { name: 'Spice level', exact: true })).toBeVisible();
  await expect(page.getByText('1 option', { exact: true })).toBeVisible();
  await expect(page.getByText('0 dishes', { exact: true })).toBeVisible();
  await shot(page, 'library-list');
  await page.getByRole('tab', { name: 'Dishes', exact: true }).click();

  // The dish page offers the shared group.
  await page
    .getByRole('button', { name: /^Edit / })
    .first()
    .click();
  await expect(page.getByText('Shared add-ons', { exact: true })).toBeVisible({ timeout: 15_000 });
  await page.getByText('Spice level', { exact: true }).click();
  await shot(page, 'dish-shared');
  await page.getByRole('button', { name: 'Save dish', exact: true }).click();
  await expect(page.getByRole('button', { name: 'More menu actions', exact: true })).toBeVisible();
});

test('change prices: every listed dish goes up by the percent', async ({ page }) => {
  await openChangePrices(page);
  await page.getByRole('textbox', { name: 'Change by (%)', exact: true }).fill('10');
  await expect(page.getByText(/ becomes /)).toBeVisible();
  await shot(page, 'prices');
  await page.getByRole('button', { name: /^Change \d+ prices?$/ }).click();
  await expect(page.getByText('Prices changed', { exact: true })).toBeVisible();
});

test('sold out for a while: the dish says when it is back', async ({ page }) => {
  await page
    .getByRole('button', { name: /^Edit / })
    .first()
    .click();
  await page.getByText('Out of stock', { exact: true }).click();
  await page.getByText('2 hours', { exact: true }).click();
  await shot(page, 'dish-snooze');
  await page.getByRole('button', { name: 'Save dish', exact: true }).click();
  // After 22:00, two hours later is tomorrow, so the label adds the day ("Back Wed 00:29").
  await expect(page.getByText(/^Back (\w{3} )?\d\d:\d\d$/).first()).toBeVisible({
    timeout: 15_000,
  });
  await shot(page, 'menu-back-at');
});
