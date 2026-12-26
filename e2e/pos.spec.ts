import { expect, test } from '@playwright/test';
import { audit } from './a11yAudit';
import { signIn } from './signIn';
import { SERVER } from './tags';
import { watchPageErrors } from './watchErrors';

const DESKTOP = { width: 1440, height: 900 };
const PHONE = { width: 390, height: 844 };

test('desktop register flips Current Sale to the left, Menu to the right, with rectangular top photos and no KPI cards', async ({
  page,
}) => {
  await page.setViewportSize(DESKTOP);
  const errors = watchPageErrors(page, { console: true });
  await signIn(page, 'Ama', { wide: true });
  await page.goto('/owner/pos');
  await expect(page.getByRole('heading', { name: 'Register' }).first()).toBeVisible({
    timeout: 15_000,
  });

  // Left = Current Sale (always visible), Right = Menu.
  const salePane = page.getByTestId('pos-current-sale');
  const menuPane = page.getByTestId('pos-menu-panel');
  await expect(salePane).toBeVisible();
  await expect(menuPane).toBeVisible();

  const saleBox = await salePane.boundingBox();
  const menuBox = await menuPane.boundingBox();
  expect(saleBox).not.toBeNull();
  expect(menuBox).not.toBeNull();
  expect(saleBox!.x).toBeLessThan(menuBox!.x);
  expect(saleBox!.x + saleBox!.width).toBeLessThanOrEqual(menuBox!.x + 8);

  // Zero reference-mockup KPI cards and zero pre-Pay destination/payment selectors in Current Sale.
  await expect(page.getByText('Total Sales')).toHaveCount(0);
  await expect(page.getByText('Avg. Order Value')).toHaveCount(0);
  await expect(page.getByRole('radio', { name: 'Takeaway' })).toHaveCount(0);
  await expect(page.getByRole('radio', { name: 'At a table' })).toHaveCount(0);
  await expect(page.getByRole('radio', { name: 'Delivery' })).toHaveCount(0);

  // Full-top rectangular food image (NOT circular borderRadius: 999).
  const firstImage = page.locator('[data-testid^="pos-dish-image-"]').first();
  await expect(firstImage).toBeVisible();
  const radius = await firstImage.evaluate((el) => parseFloat(getComputedStyle(el).borderTopLeftRadius));
  expect(radius).toBeLessThan(32);

  expect(errors).toEqual([]);
});

test(
  'the register takes a counter order, cash with change, and gives a receipt',
  SERVER,
  async ({ page }) => {
    await page.setViewportSize(DESKTOP);
    await signIn(page, 'Ama', { wide: true });
    await page.goto('/owner/pos');
    await expect(page.getByRole('heading', { name: 'Register' }).first()).toBeVisible({
      timeout: 15_000,
    });

    // Empty Current Sale disables Clear Cart and Pay.
    await expect(page.getByRole('button', { name: 'Clear Cart' })).toBeDisabled();
    await expect(page.getByRole('button', { name: 'Pay', exact: true })).toBeDisabled();

    // Add items, bump quantity in Current Sale, test trash removal and + Add Note.
    await page.getByRole('button', { name: /^Add Jollof & chicken/ }).click();
    await page.getByRole('button', { name: 'One more Jollof & chicken' }).click();
    await page.getByRole('button', { name: /^Add Sobolo/ }).click();
    await page.getByRole('button', { name: /^Add Waakye special/ }).click();
    await page.getByRole('button', { name: 'Remove Waakye special' }).click();
    await expect(page.getByRole('button', { name: 'Remove Waakye special' })).toHaveCount(0);

    await page.getByRole('button', { name: 'Add note' }).click();
    await page.getByRole('textbox', { name: 'Note for the kitchen' }).fill('Less oil');

    // Click Pay -> Step 1 (Order details) -> Takeaway -> Continue to payment -> Step 2 (Cash).
    await page.getByRole('button', { name: /^Pay GH₵145/ }).click();
    const dialog = page.getByRole('dialog');
    await expect(dialog.getByText('Order details')).toBeVisible();
    await dialog.getByRole('radio', { name: 'Takeaway' }).click();
    await dialog.getByRole('button', { name: 'Continue to payment' }).click();

    await expect(dialog.getByText('Charge GH₵145')).toBeVisible();
    await dialog.getByRole('textbox', { name: 'Cash received' }).fill('200');
    await expect(dialog.getByText('GH₵55')).toBeVisible();
    // Too little cash can't be marked paid.
    await dialog.getByRole('textbox', { name: 'Cash received' }).fill('100');
    await expect(dialog.getByText('GH₵45 still to pay')).toBeVisible();
    await expect(dialog.getByRole('button', { name: 'Mark paid' })).toBeDisabled();
    await dialog.getByRole('button', { name: 'GH₵200' }).click();
    await dialog.getByRole('button', { name: 'Mark paid' }).click();

    const receipt = page.getByRole('dialog');
    await expect(receipt.getByText(/^Paid · order #\d+$/)).toBeVisible({ timeout: 15_000 });
    await expect(receipt.getByText('Cash · give GH₵55 change')).toBeVisible();
    await expect(receipt.getByText('2 × Jollof & chicken  GH₵130')).toBeVisible();
    await expect(receipt.getByText('Change  GH₵55')).toBeVisible();
    await receipt.getByRole('button', { name: 'New order' }).click();

    await expect(page.getByRole('dialog')).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Pay', exact: true })).toBeDisabled();
  },
);

test(
  'the register sends a table order to the kitchen to pay later, and the cash pad types the amount',
  SERVER,
  async ({ page }) => {
    await page.setViewportSize(DESKTOP);
    await signIn(page, 'Ama', { wide: true });
    await page.goto('/owner/pos');
    await expect(page.getByRole('heading', { name: 'Register' }).first()).toBeVisible({
      timeout: 15_000,
    });

    await page.getByRole('button', { name: /^Add Waakye special/ }).click();
    await page.getByRole('button', { name: 'Add a note for Waakye special' }).click();
    await page.getByRole('textbox', { name: 'Note for Waakye special' }).fill('No shito');

    await page.getByRole('button', { name: /^Pay GH₵45/ }).click();
    const dialog = page.getByRole('dialog');
    await dialog.getByRole('radio', { name: 'At a table' }).click();
    await dialog.getByRole('radio', { name: 'Table 3', exact: true }).click();
    await dialog.getByRole('button', { name: 'Send to kitchen' }).click();
    await expect(page.getByText(/^Order #\d+ sent to the kitchen\.$/)).toBeVisible({
      timeout: 15_000,
    });

    // Next customer uses the numeric cash keypad in Step 2.
    await page.getByRole('button', { name: /^Add Sobolo/ }).click();
    await page.getByRole('button', { name: /^Pay GH₵15/ }).click();
    const payDialog = page.getByRole('dialog');
    await payDialog.getByRole('radio', { name: 'Takeaway' }).click();
    await payDialog.getByRole('button', { name: 'Continue to payment' }).click();
    for (const key of ['2', '0'])
      await payDialog.getByRole('button', { name: key, exact: true }).click();
    await expect(payDialog.getByRole('textbox', { name: 'Cash received' })).toHaveValue('20');
    await expect(payDialog.getByText('GH₵5', { exact: true })).toBeVisible();
  },
);

test('the register handles Clear Cart, Online pickup, Delivery fee update, and Promo menu', async ({
  page,
}) => {
  await page.setViewportSize(DESKTOP);
  await signIn(page, 'Ama', { wide: true });
  await page.goto('/owner/pos');
  await expect(page.getByRole('heading', { name: 'Register' }).first()).toBeVisible({
    timeout: 15_000,
  });

  await page.getByRole('button', { name: /^Add Jollof & chicken/ }).click();
  await page.getByRole('button', { name: 'Clear Cart' }).click();
  await expect(page.getByRole('button', { name: 'Pay', exact: true })).toBeDisabled();

  await page.getByRole('button', { name: /^Add Jollof & chicken/ }).click();
  await page.getByRole('button', { name: 'Order options' }).click();
  await page.getByRole('menuitem', { name: 'Add promo code' }).click();
  await expect(page.getByRole('textbox', { name: 'Promo code' })).toBeVisible();

  await page.getByRole('button', { name: /^Pay GH₵65/ }).click();
  const dialog = page.getByRole('dialog');

  // Online pickup validates name + Ghana phone.
  await dialog.getByRole('radio', { name: 'Online pickup' }).click();
  await dialog.getByRole('button', { name: 'Continue to payment' }).click();
  await expect(dialog.getByText('Add customer name and Ghana phone.')).toBeVisible();

  await dialog.getByRole('textbox', { name: 'Customer name' }).fill('Kwame');
  await dialog.getByRole('textbox', { name: 'Customer phone' }).fill('024 555 0192');
  await dialog.getByRole('button', { name: 'Continue to payment' }).click();
  await expect(dialog.getByText('Online pickup · Kwame')).toBeVisible();

  // Switch back to Step 1 via Change -> Delivery updates total with delivery fee.
  await dialog.getByRole('button', { name: 'Change' }).click();
  await dialog.getByRole('radio', { name: 'Delivery' }).click();
  await expect(dialog.getByText('Delivery fee')).toBeVisible();
  await expect(dialog.getByText('GH₵80')).toBeVisible();
  await dialog.getByRole('button', { name: 'Continue to payment' }).click();
  await expect(
    dialog.getByText('Add customer name, Ghana phone, and delivery address.'),
  ).toBeVisible();

  await dialog.getByRole('textbox', { name: 'Delivery address' }).fill('Oxford St, Osu');
  await dialog.getByRole('button', { name: 'Continue to payment' }).click();
  await expect(dialog.getByText('Charge GH₵80')).toBeVisible();
  await dialog.getByRole('button', { name: 'Mark paid' }).click();
  await expect(page.getByRole('dialog').getByText(/^Paid · order #\d+$/)).toBeVisible({
    timeout: 15_000,
  });
});

test('the register picks a category, searches, and filters dishes', async ({ page }) => {
  await page.setViewportSize(DESKTOP);
  await signIn(page, 'Ama', { wide: true });
  await page.goto('/owner/pos');
  await expect(page.getByRole('heading', { name: 'Register' }).first()).toBeVisible({
    timeout: 15_000,
  });

  await page.getByRole('radio', { name: /^Drinks, 1 dish$/ }).click();
  await expect(page.getByRole('button', { name: /^Add Sobolo/ })).toBeVisible();
  await expect(page.getByRole('button', { name: /^Add Jollof & chicken/ })).toHaveCount(0);
  await page.getByRole('radio', { name: /^All, \d+ dishes$/ }).click();

  await page.getByRole('textbox', { name: 'Search dishes' }).fill('Waakye');
  await expect(page.getByRole('button', { name: /^Add Waakye special/ })).toBeVisible();
  await expect(page.getByRole('button', { name: /^Add Sobolo/ })).toHaveCount(0);
  await page.getByRole('textbox', { name: 'Search dishes' }).fill('');

  await page.getByRole('button', { name: 'Filter', exact: true }).click();
  const sheet = page.getByRole('dialog');
  await sheet.getByRole('switch', { name: 'In stock only' }).click();
  await sheet.getByRole('button', { name: /^Show \d+ dish/ }).click();
  await expect(page.getByRole('button', { name: 'Filter, 1 on' })).toBeVisible();
});

test('phone viewport shows 2-column menu, bottom bar opens Current Sale sheet, and completes checkout with no overflow', async ({
  page,
}) => {
  await page.setViewportSize(PHONE);
  await signIn(page, 'Ama', { wide: false });
  await page.goto('/owner/pos');
  await expect(page.getByRole('heading', { name: 'Register' }).first()).toBeVisible({
    timeout: 15_000,
  });

  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth > window.innerWidth,
  );
  expect(overflow).toBe(false);

  await page.getByRole('button', { name: /^Add Sobolo/ }).click();
  await page.getByRole('button', { name: /1 items · Review order/ }).click();
  await expect(page.getByRole('button', { name: 'Add promo code' })).toBeVisible();
  await page.getByRole('button', { name: /^Pay GH₵15/ }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByRole('radio', { name: 'Takeaway' }).click();
  await dialog.getByRole('button', { name: 'Continue to payment' }).click();
  await dialog.getByRole('button', { name: 'Mark paid' }).click();
  await expect(page.getByRole('dialog').getByText(/^Paid · order #\d+$/)).toBeVisible({
    timeout: 15_000,
  });
});

test('register and checkout pass accessibility audit in light and dark mode', async ({ page }) => {
  await page.setViewportSize(DESKTOP);
  await signIn(page, 'Ama', { wide: true });
  await page.goto('/owner/pos');
  await expect(page.getByRole('heading', { name: 'Register' }).first()).toBeVisible({
    timeout: 15_000,
  });

  await page.getByRole('button', { name: /^Add Jollof & chicken/ }).click();
  await page.getByRole('button', { name: /^Add Sobolo/ }).click();
  expect(await audit(page, 24)).toEqual([]);

  // Also audit Checkout Step 1 (active destination tile on theme.tint) and Step 2 (Change button on theme.wash).
  await page.getByRole('button', { name: /^Pay GH₵80/ }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByRole('radio', { name: 'Takeaway' }).click();
  expect(await audit(page, 24)).toEqual([]);
  await dialog.getByRole('button', { name: 'Continue to payment' }).click();
  expect(await audit(page, 24)).toEqual([]);

  await page.emulateMedia({ colorScheme: 'dark' });
  await page.waitForTimeout(150);
  expect(await audit(page, 24)).toEqual([]);
});
