import { expect, test, type Page } from '@playwright/test';
import { signIn } from './signIn';

// The owner's Menu page as a grid of dish cards (Clarke, 9 Dec 2026), on the mock: the Register's
// category tiles, the on-the-menu switch on each card, Filter, the ☰ menu, Publish / View menu in
// the header, and the dish drawer.

test.use({ viewport: { width: 1440, height: 900 } });

const dishes = (page: Page) => page.getByRole('button', { name: /^Edit / });
const openMenu = async (page: Page, action: string) => {
  await page.getByRole('button', { name: 'More menu actions', exact: true }).click();
  await page.getByRole('menuitem', { name: action, exact: true }).click();
};

test.beforeEach(async ({ page }) => {
  await signIn(page, 'Ama', { wide: true });
  await page.goto('/owner/menu', { waitUntil: 'domcontentloaded' });
  await expect(dishes(page).first()).toBeVisible({ timeout: 30_000 });
});

test('no previews and no venue pill; a published menu offers View menu', async ({ page }) => {
  await expect(page.getByText('Walk-in', { exact: true })).toHaveCount(0);
  await expect(page.getByRole('button', { name: /^Location: / })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'View menu', exact: true })).toBeVisible();
});

test('unpublish from the ☰ menu, then Publish menu puts it back', async ({ page }) => {
  await openMenu(page, 'Unpublish menu');
  await page.getByRole('button', { name: 'Unpublish menu', exact: true }).last().click();
  const publish = page.getByRole('button', { name: 'Publish menu', exact: true });
  await expect(publish).toBeVisible();
  await publish.click();
  await expect(page.getByRole('button', { name: 'View menu', exact: true })).toBeVisible();
});

test('a category tile shows only its dishes', async ({ page }) => {
  const all = await dishes(page).count();
  await page.getByRole('radio', { name: /^Drinks, \d+ dish(es)?$/ }).click();
  await expect(page.getByRole('button', { name: 'Edit Sobolo' })).toBeVisible();
  await expect.poll(() => dishes(page).count()).toBeLessThan(all);
});

test('the switch on a card takes the dish off the menu, and Filter finds it', async ({ page }) => {
  await page.getByRole('switch', { name: 'Sobolo on the menu' }).click();
  await expect(page.getByText('Sold out', { exact: true }).first()).toBeVisible();

  await page.getByRole('button', { name: 'Filter', exact: true }).click();
  await page.getByRole('radio', { name: /^Sold out · \d+$/ }).click();
  await page.getByRole('button', { name: /^Show \d+ dish/ }).click();
  await expect(page.getByRole('button', { name: 'Edit Sobolo' })).toBeVisible();
  await expect(dishes(page)).toHaveCount(1);
});

test('Add dish and editing a dish open the drawer over the menu', async ({ page }) => {
  await page.getByRole('button', { name: 'Add dish', exact: true }).first().click();
  await expect(page.getByRole('button', { name: 'Choose photo' })).toBeVisible();
  await page.getByRole('button', { name: 'Close', exact: true }).first().click();
  await expect(page.getByRole('button', { name: 'Choose photo' })).toHaveCount(0);

  await page.getByRole('button', { name: 'Edit Sobolo' }).click();
  await expect(page.getByRole('button', { name: 'Save dish', exact: true })).toBeVisible();
  await expect(page).toHaveURL(/\/owner\/menu$/);
});

test('Reorder dishes opens the drag sheet for a section', async ({ page }) => {
  await openMenu(page, 'Reorder dishes');
  await expect(page.getByText(/^Order of /)).toBeVisible();
});
