import { expect, test } from '@playwright/test';
import { signIn } from './signIn';

// BUILD.md 9b.2 on the mock: a table's area and seats, and Settings > Reservations. Their server
// comes after Clarke's yes on the screens, so this runs on the mock only (no @server tag).
test('tables: give a table an area and seats', async ({ page }) => {
  await signIn(page);
  await page.goto('/owner/tables');
  await page.getByRole('button', { name: 'Edit Table 2' }).click();
  const sheet = page.getByRole('dialog');
  await expect(sheet.getByRole('heading', { name: 'Edit table' })).toBeVisible();
  await sheet.getByRole('textbox', { name: 'Area' }).fill('Terrace');
  await sheet.getByRole('textbox', { name: 'Seats' }).fill('0');
  await sheet.getByRole('button', { name: 'Save table' }).click();
  await expect(sheet.getByText('Seats must be a whole number from 1 to 20.')).toBeVisible();
  await sheet.getByRole('textbox', { name: 'Seats' }).fill('6');
  await sheet.getByRole('button', { name: 'Save table' }).click();
  await expect(page.getByText('Table saved')).toBeVisible();
  const table2 = page.getByRole('button', { name: 'Edit Table 2' }).locator('..');
  await expect(table2.getByText('Terrace')).toBeVisible();
  await expect(table2.getByText('6 seats')).toBeVisible();
});

test('reservations: set a deposit per guest and see what a party pays', async ({ page }) => {
  await signIn(page);
  await page.goto('/owner/reservations');
  await expect(page.getByText('Table kept for')).toBeVisible({ timeout: 15_000 });
  await page.getByRole('radio', { name: 'Per guest' }).click();
  await page.getByRole('textbox', { name: 'Amount per guest' }).fill('50');
  await expect(page.getByText(/A party of 4 pays GH₵\s?200/)).toBeVisible();
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Save', exact: true })).toHaveCount(0);
  // The demo writes its memory a moment after a change (saveDemoSoon): wait until the setting is
  // stored on the device, so the reload can't beat the write.
  await expect
    .poll(() => page.evaluate(() => localStorage.getItem('cravins-demo-memory') ?? ''))
    .toContain('"per_guest"');
  await page.reload();
  await expect(page.getByRole('radio', { name: 'Per guest', checked: true })).toBeVisible({
    timeout: 15_000,
  });
});
