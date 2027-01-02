import { expect, test, type Page } from '@playwright/test';

// The online page laid out like a storefront (design canvas, Clarke 30 Nov 2026): a top bar with
// the venue's name, offer banners then the dishes, the venue's facts in the ☰ side menu, and
// pickup or delivery chosen at checkout. Mock only. Set SHOTS_DIR for screenshots.
const shots = process.env.SHOTS_DIR;

async function shot(page: Page, name: string) {
  if (!shots) return;
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${shots}/${test.info().project.name}-${name}.png` });
}

test('the page opens on the dishes; the side menu has the facts; checkout picks the mode', async ({
  page,
}) => {
  await page.goto('/mamas-kitchen', { waitUntil: 'domcontentloaded' });
  await expect(page.getByRole('heading', { name: 'Most ordered' })).toBeVisible({
    timeout: 15_000,
  });
  await expect(page.getByRole('heading', { name: 'Full menu' })).toBeVisible();
  // The owner's offers are banners at the top; "Order now" opens the dish.
  await expect(page.getByText('Jollof Tuesday', { exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Order Jollof & chicken now' })).toBeVisible();
  // No banner block or info card on the page: the name is in the top bar only.
  await expect(page.getByText('Hours today', { exact: true })).toHaveCount(0);
  await shot(page, 'storefront');

  await page.getByRole('button', { name: 'Open the menu' }).click();
  await expect(page.getByText('Hours today', { exact: true })).toBeVisible();
  await expect(page.getByText('20 min', { exact: true })).toBeVisible();
  await expect(page.getByText('Minimum order', { exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: "About Mama's Kitchen" })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Language' })).toHaveCount(0);
  await shot(page, 'side-menu');
  await page.getByRole('button', { name: 'Close the menu' }).last().click();

  await page
    .getByRole('button', { name: /^Add .+ to your order$/ })
    .first()
    .click();
  await page.getByRole('button', { name: /^Your basket, 1 item$/ }).click();
  // Mama's has a GH₵30 minimum order (sample data): one dish is short of it.
  await expect(page.getByText(/more to reach the GH₵30 minimum order\.$/)).toBeVisible();
  await shot(page, 'checkout-minimum');
  const delivery = page.getByRole('radio', { name: /Delivery/ });
  await delivery.click();
  await expect(delivery).toBeChecked();
  await expect(page.getByRole('textbox', { name: /address/i }).first()).toBeVisible();
});

test('a dish opens over the menu, and Add puts it in the basket', async ({ page }) => {
  await page.goto('/mamas-kitchen', { waitUntil: 'domcontentloaded' });
  await page
    .getByRole('button', { name: 'Waakye special', exact: true })
    .first()
    .click({ timeout: 15_000 });
  await expect(page.getByRole('heading', { name: 'Waakye special' })).toBeVisible();
  // Still on the menu page: the dish opened over it, not on a page of its own.
  await expect(page).toHaveURL(/\/mamas-kitchen$/);
  await shot(page, 'dish');
  await page.getByRole('button', { name: 'One more' }).click();
  await page.getByRole('button', { name: /^Add to order · / }).click();
  await expect(page.getByRole('button', { name: /^Your basket, 2 items$/ })).toBeVisible();
});
