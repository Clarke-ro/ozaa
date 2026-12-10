import { expect, test } from '@playwright/test';
import { signIn } from './signIn';

// BUILD.md 9.6: finished orders on Orders > History, found by number and filtered, on the mock.

test.use({ viewport: { width: 1440, height: 900 } });

test('History lists finished orders by day, finds one by number and opens it', async ({ page }) => {
  await signIn(page, 'Ama', { wide: true });
  await page.getByRole('button', { name: 'Orders', exact: true }).first().click();
  await page.getByRole('button', { name: 'History', exact: true }).click();
  await expect(page.getByRole('heading', { name: /^Today, / })).toBeVisible();

  // Search by an order's number: only that order is left.
  const first = page.getByRole('button', { name: /, #\d+, Served, / }).first();
  const number = /#(\d+)/.exec((await first.getAttribute('aria-label')) ?? '')?.[1];
  expect(number).toBeTruthy();
  await page.getByPlaceholder('Order number, table or name').fill(`#${number}`);
  await expect(page.getByRole('button', { name: new RegExp(`, #${number}, `) })).toHaveCount(1);
  await expect(page.getByRole('button', { name: /, #\d+, (Served|Rejected), / })).toHaveCount(1);

  // Rejected shows only rejected orders.
  await page.getByPlaceholder('Order number, table or name').fill('');
  await page.getByRole('radio', { name: 'Rejected' }).click();
  await expect(page.getByRole('button', { name: /, #\d+, Served, / })).toHaveCount(0);

  // A row opens the order's own page.
  await page.getByRole('radio', { name: 'All' }).click();
  await page
    .getByRole('button', { name: /, #\d+, Served, / })
    .first()
    .click();
  await expect(page).toHaveURL(/\/owner\/orders\/ord_/);
});
