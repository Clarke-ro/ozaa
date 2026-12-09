import { expect, test } from '@playwright/test';
import { signIn } from './signIn';

// BUILD.md 9b.4 on the mock: bookings on Manage tables. Their server comes after Clarke's yes on
// the screens (9b.6), so this runs on the mock only (no @server tag).
test('bookings: find one, add one, and take a deposit', async ({ page }) => {
  await signIn(page);
  await page.goto('/owner/floor');
  await page.getByRole('tab', { name: /^Reservation/ }).click();
  await expect(page.getByText('Efua Owusu')).toBeVisible({ timeout: 15_000 });

  // The search runs on the phone: a name, or the last digits of a phone number.
  const search = page.getByRole('searchbox').or(page.getByPlaceholder('Search guests'));
  await search.first().fill('kojo');
  await expect(page.getByText('Kojo Asante')).toBeVisible();
  await expect(page.getByText('Efua Owusu')).toHaveCount(0);

  // Kojo's booking has a deposit to take.
  await page.getByRole('button', { name: /^Kojo Asante,/ }).click();
  const sheet = page.getByRole('dialog');
  await expect(sheet.getByText(/^Deposit due:/)).toBeVisible();
  await sheet.getByRole('radio', { name: 'MoMo to your number' }).click();
  await sheet.getByRole('button', { name: 'Mark deposit paid' }).click();
  await expect(page.getByText('Deposit marked paid')).toBeVisible();

  // A new booking, checked before it is sent.
  await search.first().fill('');
  await page.getByRole('button', { name: '+ Add reservation' }).click();
  const add = page.getByRole('dialog');
  await add.getByRole('textbox', { name: 'Guest name' }).fill('Esi Quaye');
  await add.getByRole('textbox', { name: 'Phone (optional)' }).fill('12');
  await add.getByRole('textbox', { name: 'Time' }).fill('21:30');
  await add.getByRole('button', { name: 'Add reservation' }).click();
  await expect(add.getByText("That phone number doesn't look right.")).toBeVisible();
  await add.getByRole('textbox', { name: 'Phone (optional)' }).fill('');
  await add.getByRole('button', { name: 'Add reservation' }).click();
  await expect(page.getByText('Reservation added')).toBeVisible();
  await expect(page.getByText('Esi Quaye')).toBeVisible();
});
