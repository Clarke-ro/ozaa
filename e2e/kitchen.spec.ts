import { expect, test, type Page } from '@playwright/test';
import { signIn } from './signIn';
import { SERVER } from './tags';
import { placeOrder } from './sampleData';

// BUILD.md 9.8: the kitchen display as a grid of ticket cards, on the mock. The page is opened from
// Orders (not by URL) so the in-browser mock keeps its state.

test.use({ viewport: { width: 1280, height: 860 } });

const chip = (page: Page, name: string) =>
  page.getByRole('button', { name: new RegExp(`^${name}, \\d+ orders$`) });

async function openKitchen(page: Page) {
  await signIn(page, 'Ama', { wide: true });
  await page.getByRole('button', { name: 'Orders', exact: true }).first().click();
  // Accept a new order so the kitchen has at least one ticket to cook.
  await page.getByRole('button', { name: 'Accept order', exact: true }).first().click();
  await page.getByRole('button', { name: 'Kitchen display', exact: true }).click();
  await expect(page).toHaveURL(/\/owner\/kitchen$/);
}

test(
  'the kitchen shows counts, filters by chip and finds orders by search',
  SERVER,
  async ({ page, request }) => {
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await placeOrder(request, 'mamas-kitchen', '7');
    await openKitchen(page);

    for (const name of ['To cook', 'Cooking', 'Late', 'Done']) {
      await expect(chip(page, name)).toBeVisible();
    }
    await expect(page.getByText('20 min').first()).toBeVisible();

    // To cook shows only tickets waiting to start: no Mark ready, no Undo.
    await chip(page, 'To cook').click();
    await expect(
      page.getByRole('button', { name: 'Start cooking', exact: true }).first(),
    ).toBeVisible();
    await expect(page.getByRole('button', { name: 'Mark ready', exact: true })).toHaveCount(0);
    // Tapping it again shows everything.
    await chip(page, 'To cook').click();

    await page.getByRole('textbox', { name: 'Search order, table or dish' }).fill('no such dish');
    await expect(page.getByText('No orders match')).toBeVisible();
    expect(errors).toEqual([]);
  },
);

test(
  'a ticket goes Start cooking, Mark ready, then Undo brings it back',
  SERVER,
  async ({ page, request }) => {
    await placeOrder(request, 'mamas-kitchen', '7');
    await openKitchen(page);

    await chip(page, 'To cook').click();
    await page.getByRole('button', { name: 'Start cooking', exact: true }).first().click();
    await chip(page, 'Cooking').click();
    await page.getByRole('button', { name: 'Mark ready', exact: true }).first().click();
    await chip(page, 'Done').click();
    const undo = page.getByRole('button', { name: 'Undo', exact: true }).first();
    await expect(undo).toBeVisible();
    await expect(page.getByText(/^Done in \d+ min/).first()).toBeVisible();
    await undo.click();
    await chip(page, 'Cooking').click();
    await expect(
      page.getByRole('button', { name: 'Mark ready', exact: true }).first(),
    ).toBeVisible();
  },
);
