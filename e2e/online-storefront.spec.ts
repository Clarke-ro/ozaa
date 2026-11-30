import { expect, test, type Page } from '@playwright/test';

// The online page's new top (BUILD.md 5b.7, laid out like a storefront, Clarke 2026-11-30): a top
// bar, the banner with the logo, the name and an info card, and Pickup or Delivery chosen up front
// and carried into checkout. Mock only. Set SHOTS_DIR for screenshots.
const shots = process.env.SHOTS_DIR;

async function shot(page: Page, name: string) {
  if (!shots) return;
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${shots}/${test.info().project.name}-${name}.png` });
}

test('pickup or delivery is chosen at the top and checkout opens on it', async ({ page }) => {
  await page.goto('/mamas-kitchen', { waitUntil: 'domcontentloaded' });
  await expect(page.getByRole('heading', { name: "Mama's Kitchen" })).toBeVisible({
    timeout: 15_000,
  });
  await expect(page.getByText('Hours', { exact: true })).toBeVisible();
  await expect(page.getByRole('link', { name: /About Mama's Kitchen/ })).toBeVisible();
  await shot(page, 'storefront');

  const delivery = page.getByRole('radio', { name: /Delivery/ });
  await delivery.click();
  await expect(delivery).toBeChecked();

  await page
    .getByRole('button', { name: /^Add .+ to your order$/ })
    .first()
    .click();
  await page.getByRole('button', { name: /View order/ }).click();
  await expect(page.getByRole('radio', { name: /Delivery/ })).toBeChecked();
  await expect(page.getByRole('textbox', { name: /address/i }).first()).toBeVisible();
});
