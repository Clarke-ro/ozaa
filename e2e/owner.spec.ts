import { expect, test, type Page } from '@playwright/test';
import { signIn as signInStaff } from './signIn';
import { SERVER } from './tags';

// The owner's phone tabs (see tabsFor in src/features/owner/chrome/nav.ts).
const tabs = [
  ['Overview', 'owner-dashboard'],
  ['Orders', 'owner-orders'],
  ['Menu', 'owner-menu'],
  ['Loyalty', 'owner-loyalty'],
] as const;

// Everything else the owner reaches from More. Previews are labelled "<name>, Preview".
// Branding moved into Menu Studio; Services & Wi-Fi and Socials live inside Business sub-tabs.
const moreItems = [
  ['Manage tables', 'owner-floor'],
  ['Scan and stamp', 'owner-scan'],
  ['QR codes and links', 'owner-tables'],
  ['Ordering', 'owner-ordering'],
  ['Custom links', 'owner-links'],
  ['Feedback', 'owner-feedback'],
  ['Reviews', 'owner-reviews'],
  ['Staff', 'owner-staff'],
  ['Scanner devices', 'owner-devices'],
  ['Business and locations', 'owner-business'],
  ['Settings', 'owner-settings'],
  ['Store notice', 'owner-notice'],
  ['Customers', 'owner-customers'],
  ['Promos and coupons', 'owner-promos'],
  ['Integrations', 'owner-integrations'],
  ['Billing', 'owner-billing'],
  ['Analytics', 'owner-analytics'],
  // Reservations is hidden while RESERVATIONS_ENABLED is false.
  // The roadmap previews (Stock, Cravins AI, Marketing) are off unless PREVIEWS_ENABLED=true.
] as const;

// On wide screens these live inside Settings: the sidebar's Settings row, then a tab (short name).
const settingsTabs: Record<string, string> = {
  'Business and locations': 'Business',
  Staff: 'Staff',
  'Scanner devices': 'Devices',
  Integrations: 'Integrations',
  Billing: 'Billing',
};

async function waitLoaded(page: Page) {
  await page.waitForTimeout(350);
  // Only the loading skeletons. Other progress bars (the setup checklist on Today) stay on screen.
  await expect(page.getByRole('progressbar', { name: 'Loading', exact: true })).toHaveCount(0, {
    timeout: 10_000,
  });
  await page.waitForTimeout(250);
}

async function signInAsOwner(page: Page, wide = false) {
  await signInStaff(page, 'Ama', { wide });
  await waitLoaded(page);
}

test(
  'owner screens on phone (390x844): every tab and every More item opens, with a way back',
  SERVER,
  async ({ page }) => {
    test.setTimeout(120_000);
    await page.setViewportSize({ width: 390, height: 844 });
    await signInAsOwner(page);
    for (const [label, name] of tabs) {
      await page.getByRole('tab', { name: label, exact: true }).click();
      await waitLoaded(page);
      // Tabs are roots: no back button.
      await expect(page.getByRole('button', { name: 'Back', exact: true })).toHaveCount(0);
      await page.screenshot({ path: `test-results/${name}-phone.png`, fullPage: false });
    }
    for (const [label, name] of moreItems) {
      await page.getByRole('tab', { name: 'More', exact: true }).click();
      await waitLoaded(page);
      await page.getByRole('button', { name: label, exact: true }).click();
      await waitLoaded(page);
      if (name === 'owner-tables') {
        // The canvas shows every table's card under All tables, with its own Print and Download.
        await expect(page.getByRole('heading', { name: 'All tables' })).toBeVisible();
      }
      await page.screenshot({ path: `test-results/${name}-phone.png`, fullPage: false });
      // Non-tab pages opened from More show an in-app Back button so mobile web users are never trapped.
      if (name === 'owner-setup') {
        await page.getByRole('button', { name: 'Close', exact: true }).click();
      } else {
        await page.getByRole('button', { name: 'Back', exact: true }).click();
      }
      await expect(
        page.getByRole('tab', { name: 'More', exact: true, selected: true }),
      ).toBeVisible();
    }
  },
);

test('owner screens on tablet (1024x768) use the sidebar', SERVER, async ({ page }) => {
  await page.setViewportSize({ width: 1024, height: 768 });
  await signInAsOwner(page, true);
  // Your own profile isn't a sidebar row: the owner button at the foot of the sidebar opens it.
  for (const [label, name] of [...tabs, ...moreItems].filter(([label]) => label !== 'Settings')) {
    const tab = settingsTabs[label];
    if (tab) {
      await page.getByRole('button', { name: 'Settings', exact: true }).first().click();
      await page.getByRole('tab', { name: tab, exact: true }).click();
    } else {
      await page.getByRole('button', { name: label, exact: true }).first().click();
    }
    await waitLoaded(page);
    await page.screenshot({ path: `test-results/${name}-tablet.png`, fullPage: false });
  }
  await page.getByRole('button', { name: /Profile and settings$/ }).click();
  await waitLoaded(page);
  await expect(page.getByRole('button', { name: 'Help', exact: true })).toBeVisible();
});

test('the folded sidebar stays folded on the next page', SERVER, async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await signInAsOwner(page, true);
  await page.getByRole('button', { name: 'Collapse sidebar', exact: true }).click();
  await page.getByRole('button', { name: 'Orders', exact: true }).first().click();
  await waitLoaded(page);
  await expect(page.getByRole('button', { name: 'Expand sidebar', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Expand sidebar', exact: true }).click();
});

test('Settings shows its dedicated secondary side-panel beside the main sidebar', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await signInAsOwner(page, true);
  await page.getByRole('button', { name: 'Settings', exact: true }).first().click();
  await waitLoaded(page);

  const settingsNav = page.getByRole('tablist', { name: 'Settings', exact: true });
  await expect(settingsNav).toBeVisible();
  await expect(settingsNav.getByRole('tab', { name: 'Business', exact: true })).toHaveAttribute(
    'aria-selected',
    'true',
  );
  await expect(page.getByRole('heading', { name: 'Business and locations' })).toBeVisible();
  await page.screenshot({ path: 'test-results/settings-side-panel-business.png' });

  // Jump straight to Services & Wi-Fi and Social links from the Settings side-panel.
  await settingsNav.getByRole('tab', { name: 'Services & Wi-Fi', exact: true }).click();
  await waitLoaded(page);
  await expect(page).toHaveURL(/\/owner\/services$/);
  await expect(
    settingsNav.getByRole('tab', { name: 'Services & Wi-Fi', exact: true }),
  ).toHaveAttribute('aria-selected', 'true');

  await settingsNav.getByRole('tab', { name: 'Social links', exact: true }).click();
  await waitLoaded(page);
  await expect(page).toHaveURL(/\/owner\/socials$/);

  // Opening a nested integration detail keeps the Settings side-panel docked with Integrations active.
  await settingsNav.getByRole('tab', { name: 'Integrations', exact: true }).click();
  await waitLoaded(page);
  await page.screenshot({ path: 'test-results/settings-side-panel-integrations.png' });
  await page.goto('/owner/integrations/paystack', { waitUntil: 'domcontentloaded' });
  await waitLoaded(page);
  await expect(settingsNav).toBeVisible();
  await expect(settingsNav.getByRole('tab', { name: 'Integrations', exact: true })).toHaveAttribute(
    'aria-selected',
    'true',
  );
  await expect(page.getByRole('heading', { name: 'Paystack' })).toBeVisible();
});
