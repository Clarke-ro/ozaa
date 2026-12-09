import { expect, test, type Page } from '@playwright/test';
import { signIn } from './signIn';

// The owner's Menu page as a grid of dish cards (Clarke, 9 Dec 2026), on the mock: section chips
// with counts, the on-the-menu switch on each card, Filter, and Reorder dishes in the ⋮ menu.

test.use({ viewport: { width: 1440, height: 900 } });

const dishes = (page: Page) => page.getByRole('button', { name: /^Edit / });

test.beforeEach(async ({ page }) => {
  await signIn(page, 'Ama', { wide: true });
  await page.goto('/owner/menu', { waitUntil: 'domcontentloaded' });
  await expect(dishes(page).first()).toBeVisible({ timeout: 30_000 });
});

test('the previews are gone, and the publish switch is still on the page', async ({ page }) => {
  await expect(page.getByText('Walk-in', { exact: true })).toHaveCount(0);
  await expect(page.getByRole('switch', { name: 'Menu is published' })).toBeVisible();
});

test('a section chip shows only its dishes', async ({ page }) => {
  const all = await dishes(page).count();
  await page.getByRole('tab', { name: /^Drinks, \d+$/ }).click();
  await expect(page.getByRole('button', { name: 'Edit Sobolo' })).toBeVisible();
  await expect.poll(() => dishes(page).count()).toBeLessThan(all);
});

test('the switch on a card takes the dish off the menu, and Filter finds it', async ({ page }) => {
  const toggle = page.getByRole('switch', { name: 'Sobolo on the menu' });
  await toggle.click();
  await expect(page.getByText('Sold out', { exact: true }).first()).toBeVisible();

  await page.getByRole('button', { name: 'Filter', exact: true }).click();
  await page.getByRole('radio', { name: /^Sold out · \d+$/ }).click();
  await page.getByRole('button', { name: /^Show \d+ dish/ }).click();
  await expect(page.getByRole('button', { name: 'Edit Sobolo' })).toBeVisible();
  await expect(dishes(page)).toHaveCount(1);
});

test('Reorder dishes opens the drag sheet for a section', async ({ page }) => {
  await page.getByRole('button', { name: 'More menu actions', exact: true }).click();
  await page.getByRole('menuitem', { name: 'Reorder dishes', exact: true }).click();
  await expect(page.getByText(/^Order of /)).toBeVisible();
});
