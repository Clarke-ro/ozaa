import { expect, test, type Page } from '@playwright/test';
import { PAYMENT_PAGE, SERVER } from './tags';

// The order and its payment are one page (Clarke, 2026-11-23): MoMo (Paystack) and Cash at
// tables; online pickup and delivery are paid in the app via Paystack MoMo only (no Cash, no
// in-app Card — card payments use an external terminal at the counter).

async function basket(page: Page) {
  await page
    .getByRole('button', { name: /^Add .+ to your order$/ })
    .first()
    .click({ timeout: 15_000 });
  await page.getByRole('button', { name: /View order/ }).click();
}

test('table: the order page has MoMo and Cash only, and MoMo opens the payment page', async ({
  page,
}) => {
  await page.goto('/mamas-kitchen/t/12?k=demo', { waitUntil: 'domcontentloaded' });
  await page.getByRole('button', { name: /^Menu/ }).first().click({ timeout: 15_000 });
  await basket(page);
  await expect(page.getByRole('radio', { name: /^MoMo/ })).toBeChecked();
  await expect(page.getByRole('radio', { name: /^Cash/ })).toBeVisible();
  await expect(page.getByRole('radio', { name: /^Card/ })).toHaveCount(0);
  // Whole bill and no tip to start (Clarke, 2026-11-23).
  await expect(page.getByRole('radio', { name: 'Whole bill' })).toBeChecked();
  await expect(page.getByRole('radio', { name: 'No tip' })).toBeChecked();
  await page.screenshot({ path: 'test-results/payment-table.png', fullPage: true });
  await page.getByRole('button', { name: 'Place order', exact: true }).click();
  await page.getByRole('button', { name: 'Pay', exact: true }).click({ timeout: 15_000 });
  await expect(page).toHaveURL(/\/mamas-kitchen\/pay\?reference=/, { timeout: 15_000 });
  await expect(page.getByRole('heading', { name: 'Order paid' })).toBeVisible({
    timeout: 20_000,
  });
});

test('table: Cash places an unpaid order and lands on status', SERVER, async ({ page }) => {
  await page.goto('/mamas-kitchen/t/12?k=demo', { waitUntil: 'domcontentloaded' });
  await page.getByRole('button', { name: /^Menu/ }).first().click({ timeout: 15_000 });
  await basket(page);
  await page.getByRole('radio', { name: /^Cash/ }).click();
  // Paid in person, so no tip or split here.
  await expect(page.getByRole('radio', { name: 'No tip' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Place order', exact: true }).click();
  await expect(page).toHaveURL(/\/mamas-kitchen\/status$/, { timeout: 15_000 });
});

test('online pickup: paid in the app, so no Cash, no Card, and no split', async ({ page }) => {
  await page.goto('/bean-there', { waitUntil: 'domcontentloaded' });
  await basket(page);
  await page.getByRole('textbox', { name: 'Your name' }).fill('Ama');
  await page.getByRole('textbox', { name: 'Phone number' }).fill('024 123 4567');
  await expect(page.getByRole('radio', { name: /^MoMo/ })).toBeChecked();
  await expect(page.getByRole('radio', { name: /^Cash/ })).toHaveCount(0);
  await expect(page.getByRole('radio', { name: /^Card/ })).toHaveCount(0);
  await expect(page.getByText(/Split equally/)).toHaveCount(0);
  await page.getByRole('button', { name: 'Place order', exact: true }).click();
  // The mock's stand-in page, or Paystack's real test page against the real server.
  await expect(page).toHaveURL(PAYMENT_PAGE, { timeout: 15_000 });
});

test('online delivery: paid in the app via MoMo only, never Cash', async ({ page }) => {
  await page.goto('/mamas-kitchen', { waitUntil: 'domcontentloaded' });
  await basket(page);
  await page.getByRole('radio', { name: 'Delivery' }).click();
  await expect(page.getByRole('radio', { name: /^MoMo/ })).toBeChecked();
  await expect(page.getByRole('radio', { name: /^Cash/ })).toHaveCount(0);
  await expect(page.getByRole('radio', { name: /^Card/ })).toHaveCount(0);
  await expect(page.getByText(/Split equally/)).toHaveCount(0);
});

test(
  'a venue without payments in the app sends the order straight to the kitchen',
  SERVER,
  async ({ page }) => {
    await page.goto('/auntie-akos/t/7?k=demo', { waitUntil: 'domcontentloaded' });
    await page.getByRole('button', { name: /^Menu/ }).first().click({ timeout: 15_000 });
    await basket(page);
    await page.getByRole('button', { name: 'Send to kitchen' }).click();
    await expect(page).toHaveURL(/\/auntie-akos\/status$/, { timeout: 15_000 });
  },
);

test(
  'an online customer typing a table page address is sent to the online menu',
  SERVER,
  async ({ page }) => {
    await page.goto('/mamas-kitchen/wifi', { waitUntil: 'domcontentloaded' });
    await expect(page).toHaveURL(/\/mamas-kitchen$/, { timeout: 15_000 });
    await page.goto('/mamas-kitchen/play', { waitUntil: 'domcontentloaded' });
    await expect(page).toHaveURL(/\/mamas-kitchen$/, { timeout: 15_000 });
  },
);

test('table: instructions for the whole order go with it', async ({ page }) => {
  await page.goto('/mamas-kitchen/t/12?k=demo', { waitUntil: 'domcontentloaded' });
  await page.getByRole('button', { name: /^Menu/ }).first().click({ timeout: 15_000 });
  await basket(page);
  await page.getByRole('button', { name: 'Add instructions' }).click();
  await page
    .getByRole('textbox', { name: 'Instructions for the kitchen' })
    .fill('No pepper, please');
  await page.getByRole('radio', { name: /^Cash/ }).click();
  await page.getByRole('button', { name: 'Place order', exact: true }).click();
  await expect(page).toHaveURL(/\/mamas-kitchen\/status$/, { timeout: 15_000 });
  await expect(page.getByText('Your note: No pepper, please')).toBeVisible({ timeout: 15_000 });
});
