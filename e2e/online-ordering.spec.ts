import { expect, test, type Page } from '@playwright/test';
import { PAYMENT_PAGE, SERVER } from './tags';

// The venue's own link (/slug) is online ordering, menu first; a table's QR (/slug/t/7) is the
// table guest's home with its services list. Neither may land on the other (Clarke, 2026-11-16).

function watchErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  return errors;
}

async function addFirstDish(page: Page) {
  await page
    .getByRole('button', { name: /^Add .+ to your order$/ })
    .first()
    .click({ timeout: 15_000 });
}

test(
  'the menu link opens the menu first, and a pickup order reaches its status page',
  SERVER,
  async ({ page }) => {
    const errors = watchErrors(page);
    await page.goto('/bean-there', { waitUntil: 'domcontentloaded' });
    await expect(page.getByRole('tab', { name: 'Coffee', exact: true })).toBeVisible({
      timeout: 15_000,
    });
    // The venue's facts live in the ☰ side menu (Clarke, 2026-11-30).
    await page.getByRole('button', { name: 'Open the menu' }).click();
    await expect(page.getByRole('button', { name: /About Bean There/ })).toBeVisible();
    await expect(page.getByText('15 min', { exact: true })).toBeVisible();
    await page.getByRole('button', { name: 'Close the menu' }).last().click();
    // No table home here: the services list belongs to table guests.
    await expect(page.getByText('At your table')).toHaveCount(0);
    await page.screenshot({ path: 'test-results/online-menu.png' });

    await addFirstDish(page);
    await page.getByRole('button', { name: /View order/ }).click();
    await page.getByRole('textbox', { name: 'Your name' }).fill('Ama');
    await page.getByRole('textbox', { name: 'Phone number' }).fill('024 123 4567');
    // Pickup is paid in the app: the order goes, then the payment page (payment-step.spec.ts).
    await page.getByRole('button', { name: 'Place order', exact: true }).click();
    // The mock's stand-in page, or Paystack's real test page against the real server.
    await expect(page).toHaveURL(PAYMENT_PAGE, { timeout: 15_000 });
    await expect(page.getByText(/unauthori[sz]ed|errors\./i)).toHaveCount(0);
    expect(errors).toEqual([]);
  },
);

test(
  'a table QR opens the table home with its list first, and stays on the table address',
  SERVER,
  async ({ page }) => {
    await page.goto('/bean-there/t/7?k=demo', { waitUntil: 'domcontentloaded' });
    await expect(page.getByText('At your table')).toBeVisible({ timeout: 15_000 });
    await expect(page).toHaveURL(/\/bean-there\/t\/7(\?k=demo)?$/);
    await page.getByRole('button', { name: /^Menu/ }).first().click();
    await expect(page).toHaveURL(/\/bean-there\/menu$/, { timeout: 15_000 });
    await page.getByRole('button', { name: 'Back', exact: true }).click();
    await expect(page).toHaveURL(/\/bean-there\/t\/7(\?k=demo)?$/, { timeout: 15_000 });
    await expect(page.getByText('At your table')).toBeVisible({ timeout: 15_000 });
  },
);

test(
  'opening the menu link after a table scan orders online, never to that table',
  SERVER,
  async ({ page }) => {
    await page.goto('/bean-there/t/7?k=demo', { waitUntil: 'domcontentloaded' });
    await expect(page.getByText('At your table')).toBeVisible({ timeout: 15_000 });
    await page.goto('/bean-there', { waitUntil: 'domcontentloaded' });
    await addFirstDish(page);
    await page.getByRole('button', { name: /View order/ }).click();
    // The online checkout asks for contact details; a table order wouldn't.
    await expect(page.getByRole('textbox', { name: 'Your name' })).toBeVisible({ timeout: 15_000 });
    await expect(page.getByText(/Table 7/)).toHaveCount(0);
  },
);

test(
  'a venue that takes no online orders: its link is a menu to browse, with no basket',
  SERVER,
  async ({ page }) => {
    await page.goto('/auntie-akos', { waitUntil: 'domcontentloaded' });
    await expect(page.getByRole('tab', { name: 'Fufu', exact: true })).toBeVisible({
      timeout: 15_000,
    });
    await expect(page.getByRole('button', { name: /^Add .+ to your order$/ })).toHaveCount(0);
    // The same dish from a table scan can be ordered.
    await page.goto('/auntie-akos/t/7?k=demo', { waitUntil: 'domcontentloaded' });
    await page.getByRole('button', { name: /^Menu/ }).first().click({ timeout: 15_000 });
    await expect(
      page.getByRole('button', { name: /^Add .+ to your order$/ }).first(),
    ).toBeVisible();
  },
);
