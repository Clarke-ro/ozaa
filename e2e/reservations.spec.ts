import { expect, test } from '@playwright/test';
import { signIn } from './signIn';

// Reservations and Events are feature-flagged off (RESERVATIONS_ENABLED / EVENTS_ENABLED = false).
// All underlying code stays in the repo; these checks prove users cannot see or enter them.
test('reservations and events UI are hidden and direct links redirect away', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 844 });
  await signIn(page, 'Ama', { wide: true });

  // Owner Floor: no Reservation tab, no + Add reservation button, and no Reserved legend item.
  await page.goto('/owner/floor');
  await expect(page.getByRole('tab', { name: /^All/ })).toBeVisible({ timeout: 15_000 });
  await expect(page.getByRole('tab', { name: /^Reservation/ })).toHaveCount(0);
  await expect(page.getByRole('button', { name: '+ Add reservation' })).toHaveCount(0);
  await expect(page.getByText('Reserved', { exact: true })).toHaveCount(0);

  // Owner Settings: no Reservations tab, and direct /owner/reservations redirects home.
  await page.goto('/owner/business');
  await expect(page.getByRole('tab', { name: 'Business', exact: true })).toBeVisible({
    timeout: 15_000,
  });
  await expect(page.getByRole('tab', { name: 'Reservations', exact: true })).toHaveCount(0);

  // Business > Services & Wi-Fi: no Reserve a table or Events rows.
  await page.getByRole('tab', { name: 'Services & Wi-Fi', exact: true }).click();
  await expect(page.getByText('Menu', { exact: true }).first()).toBeVisible({ timeout: 15_000 });
  await expect(page.getByText('Reserve a table', { exact: true })).toHaveCount(0);
  await expect(page.getByText('Events', { exact: true })).toHaveCount(0);

  await page.goto('/owner/reservations');
  await expect(page).toHaveURL(/\/owner$/);

  // Guest routes: /reserve and /events redirect back to venue home (never a "Coming soon" page).
  await page.goto('/mamas-kitchen/reserve');
  await expect(page).toHaveURL(/\/mamas-kitchen$/);
  await expect(page.getByText('Coming soon.')).toHaveCount(0);

  await page.goto('/mamas-kitchen/events');
  await expect(page).toHaveURL(/\/mamas-kitchen$/);
  await expect(page.getByText('Coming soon.')).toHaveCount(0);

  // Seated table guests never see Reserve/Events cards and redirect right back to their table home.
  await page.goto('/mamas-kitchen/t/12?k=demo');
  await expect(page.getByRole('heading', { name: 'At your table' })).toBeVisible({
    timeout: 15_000,
  });
  await expect(page.getByRole('button', { name: 'Reserve a table' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Events' })).toHaveCount(0);
  await page.goto('/mamas-kitchen/reserve');
  await expect(page).toHaveURL(/\/mamas-kitchen\/t\/12$/);
  await page.goto('/mamas-kitchen/events');
  await expect(page).toHaveURL(/\/mamas-kitchen\/t\/12$/);
});

// Preserved for when RESERVATIONS_ENABLED is turned back on.
test.skip('bookings: find one, add one, and take a deposit', async ({ page }) => {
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
