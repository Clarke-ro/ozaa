import { expect, test } from '@playwright/test';
import { signIn } from './signIn';

// Phase 8, Stock on the mock (canvas Stock page). Its server comes after Clarke's yes, so this
// runs on the mock only (no @server tag).
test('stock: see what is low, record a delivery, and read a dish recipe', async ({ page }) => {
  const wide = (page.viewportSize()?.width ?? 0) >= 1024;
  await signIn(page);
  await page.goto('/owner/stock');
  await expect(page.getByRole('heading', { name: 'Stock' }).first()).toBeVisible({
    timeout: 15_000,
  });

  await page.getByRole('tab', { name: 'Running low' }).click();
  await expect(page.getByText('Tilapia', { exact: true })).toBeVisible();
  await expect(page.getByText('Rice', { exact: true })).toHaveCount(0);

  if (wide) await page.getByRole('button', { name: 'Change stock' }).first().click();
  else
    await page
      .getByRole('button', { name: /^Corn dough|^Tilapia/ })
      .first()
      .click();
  const sheet = page.getByRole('dialog');
  await expect(sheet.getByRole('heading').first()).toBeVisible();
  await sheet.getByRole('radio', { name: /Delivery/ }).click();
  await sheet.getByRole('textbox').first().fill('20');
  await expect(sheet.getByText(/After this/)).toBeVisible();
  await sheet.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByText('Stock saved')).toBeVisible();

  await page.goto('/owner/menu/dish/itm_mamas2');
  await expect(page.getByRole('heading', { name: 'Recipe' })).toBeVisible({ timeout: 15_000 });
  await expect(page.getByText('3 portions left')).toBeVisible();
  await expect(page.getByText(/Tilapia runs out first/)).toBeVisible();
  await page.getByRole('button', { name: '+ Add ingredient' }).click();
  await page.getByRole('dialog').getByRole('button', { name: /^Rice/ }).click();
  await expect(page.getByRole('textbox', { name: 'Amount of Rice' })).toBeVisible();
});
