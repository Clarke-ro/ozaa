import { expect, test } from '@playwright/test';
import { REAL_SERVER, signIn } from './signIn';
import { SERVER } from './tags';

test.describe('Restaurant Log Book (/owner/activity)', () => {
  test(
    'owner opens Log book via /owner/notifications redirect, logs a shift handover, and searches it',
    SERVER,
    async ({ page }) => {
      await page.setViewportSize({ width: 1280, height: 900 });
      await signIn(page, 'Ama', { wide: true });

      // Sidebar shows Log book (no Notifications or Calls)
      await expect(page.getByRole('button', { name: 'Log book', exact: true })).toBeVisible();
      await expect(page.getByRole('button', { name: 'Notifications', exact: true })).toHaveCount(0);
      await expect(page.getByRole('button', { name: 'Calls', exact: true })).toHaveCount(0);

      // Legacy /owner/notifications redirects cleanly to /owner/activity
      await page.goto('/owner/notifications', { waitUntil: 'domcontentloaded' });
      await expect(page).toHaveURL(/\/owner\/activity$/);
      await expect(page.getByRole('heading', { name: 'Log book', exact: true })).toBeVisible();

      // Category filter chips appear
      await expect(
        page.getByRole('tablist', { name: 'Filter log book by category' }),
      ).toBeVisible();

      if (!REAL_SERVER) {
        // Seeded multi-day entries appear in demo/mock mode
        await expect(page.getByText('Ama started shift').first()).toBeVisible();
        await page.getByRole('tab', { name: /^Orders/ }).click();
        await expect(page.getByText('Order #25 placed · Table 4').first()).toBeVisible();
        await page.getByRole('tab', { name: /^All/ }).click();
      }

      // Log a shift handover
      await page.getByRole('button', { name: 'Log shift', exact: true }).click();
      await expect(
        page.getByRole('heading', { name: 'Log shift entry', exact: true }),
      ).toBeVisible();

      await page.getByRole('radio', { name: 'Handover', exact: true }).click();
      await page
        .getByRole('textbox', { name: 'Note', exact: true })
        .fill('Evening handover: grill cleaned and cash float counted.');
      await page.getByRole('button', { name: 'Save entry', exact: true }).click();

      // New shift handover appears immediately and is searchable
      await expect(
        page.getByText('Evening handover: grill cleaned and cash float counted.').first(),
      ).toBeVisible();
      await expect(page.getByRole('button', { name: 'Export CSV', exact: true })).toBeEnabled();

      const search = page.getByRole('textbox', { name: 'Search log book...' });
      await search.fill('grill cleaned');
      await expect(
        page.getByText('Evening handover: grill cleaned and cash float counted.').first(),
      ).toBeVisible();
    },
  );

  test('waiter sees allowed categories only and never sees Settings category', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await signIn(page, 'Kwesi', { wide: true });

    await page.getByRole('button', { name: 'Log book', exact: true }).click();
    await expect(page.getByRole('heading', { name: 'Log book', exact: true })).toBeVisible();
    await expect(page.getByRole('tab', { name: /^Orders/ })).toBeVisible();
    await expect(page.getByRole('tab', { name: /^Shifts & team/ })).toBeVisible();
    await expect(page.getByRole('tab', { name: /^Settings/ })).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Log shift', exact: true })).toBeVisible();
  });
});
