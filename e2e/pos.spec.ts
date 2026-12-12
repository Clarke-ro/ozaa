import { expect, test } from '@playwright/test';
import { signIn } from './signIn';
import { SERVER } from './tags';

// Phase 7, POS v1 (canvas POS page): a counter order from the register, paid in cash with
// change, then the receipt and a fresh order. Phones open the order from the bottom bar.
test(
  'the register takes a counter order, cash with change, and gives a receipt',
  SERVER,
  async ({ page }) => {
    const wide = (page.viewportSize()?.width ?? 0) >= 1024;
    await signIn(page);
    await page.goto('/owner/pos');
    await expect(page.getByRole('heading', { name: 'Register' }).first()).toBeVisible({
      timeout: 15_000,
    });

    // Checkout stays hidden until at least one dish is selected.
    await expect(page.getByRole('button', { name: /^Charge/ })).toHaveCount(0);

    await page.getByRole('button', { name: /^Add Jollof & chicken/ }).click();
    // Once a dish is in the order, its Add button becomes − 1 +.
    await page.getByRole('button', { name: 'One more Jollof & chicken' }).click();
    await page.getByRole('button', { name: /^Add Sobolo/ }).click();
    await expect(page.getByLabel('2 in the order')).toBeVisible();

    if (!wide) await page.getByRole('button', { name: /3 items · Review order/ }).click();
    await page.getByRole('radio', { name: 'Takeaway' }).click();
    await page.getByRole('button', { name: /^Charge GH₵145/ }).click();

    const charge = page.getByRole('dialog');
    await expect(charge.getByText('Charge GH₵145')).toBeVisible();
    await charge.getByRole('textbox', { name: 'Cash received' }).fill('200');
    await expect(charge.getByText('GH₵55')).toBeVisible();
    // Too little cash can't be marked paid.
    await charge.getByRole('textbox', { name: 'Cash received' }).fill('100');
    await expect(charge.getByText('GH₵45 still to pay')).toBeVisible();
    await expect(charge.getByRole('button', { name: 'Mark paid' })).toBeDisabled();
    await charge.getByRole('button', { name: 'GH₵200' }).click();
    await charge.getByRole('button', { name: 'Mark paid' }).click();

    const receipt = page.getByRole('dialog');
    await expect(receipt.getByText(/^Paid · order #\d+$/)).toBeVisible({ timeout: 15_000 });
    await expect(receipt.getByText('Cash · give GH₵55 change')).toBeVisible();
    await expect(receipt.getByText('2 × Jollof & chicken  GH₵130')).toBeVisible();
    await expect(receipt.getByText('Change  GH₵55')).toBeVisible();
    await receipt.getByRole('button', { name: 'New order' }).click();

    await expect(page.getByRole('dialog')).toHaveCount(0);
    await expect(page.getByLabel('2 in the order')).toHaveCount(0);
    await expect(page.getByRole('button', { name: /^Charge/ })).toHaveCount(0);
  },
);

// Register v2 (BUILD.md 7.3): an order for a table, with a note on one dish, goes to the kitchen
// unpaid; the cash pad types what the customer handed over.
test(
  'the register sends a table order to the kitchen to pay later, and the cash pad types the amount',
  SERVER,
  async ({ page }) => {
    const wide = (page.viewportSize()?.width ?? 0) >= 1024;
    await signIn(page);
    await page.goto('/owner/pos');
    await expect(page.getByRole('heading', { name: 'Register' }).first()).toBeVisible({
      timeout: 15_000,
    });

    await page.getByRole('button', { name: /^Add Waakye special/ }).click();
    if (!wide) await page.getByRole('button', { name: /1 items · Review order/ }).click();
    await page.getByRole('radio', { name: 'At a table' }).click();
    // One line for the table; it opens the list and closes once one is picked.
    await page.getByRole('button', { name: /Change table$/ }).click();
    await page.getByRole('radio', { name: 'Table 3', exact: true }).click();
    await expect(page.getByRole('button', { name: 'Table 3. Change table' })).toBeVisible();
    await expect(page.getByRole('radio', { name: 'Table 3', exact: true })).toHaveCount(0);
    await page.getByRole('button', { name: 'Add a note for Waakye special' }).click();
    await page.getByRole('textbox', { name: 'Note for Waakye special' }).fill('No shito');
    await page.getByRole('button', { name: 'Send to kitchen' }).click();
    await expect(page.getByText(/^Order #\d+ sent to the kitchen\.$/)).toBeVisible({
      timeout: 15_000,
    });

    // The register is empty again, ready for the next customer.
    await page.getByRole('button', { name: /^Add Sobolo/ }).click();
    if (!wide) await page.getByRole('button', { name: /1 items · Review order/ }).click();
    await page.getByRole('radio', { name: 'Takeaway' }).click();
    await page.getByRole('button', { name: /^Charge GH₵15/ }).click();
    const charge = page.getByRole('dialog');
    for (const key of ['2', '0'])
      await charge.getByRole('button', { name: key, exact: true }).click();
    await expect(charge.getByRole('textbox', { name: 'Cash received' })).toHaveValue('20');
    await expect(charge.getByText('GH₵5', { exact: true })).toBeVisible();
  },
);

// Register v2: category cards pick a section; Filter narrows the dishes and shows how many are on.
test('the register picks a category from the cards and filters the dishes', async ({ page }) => {
  await signIn(page);
  await page.goto('/owner/pos');
  await expect(page.getByRole('heading', { name: 'Register' }).first()).toBeVisible({
    timeout: 15_000,
  });

  await page.getByRole('radio', { name: /^Drinks, 1 dish$/ }).click();
  await expect(page.getByRole('button', { name: /^Add Sobolo/ })).toBeVisible();
  await expect(page.getByRole('button', { name: /^Add Jollof & chicken/ })).toHaveCount(0);
  await page.getByRole('radio', { name: /^All, \d+ dishes$/ }).click();

  await page.getByRole('button', { name: 'Filter', exact: true }).click();
  const sheet = page.getByRole('dialog');
  await sheet.getByRole('switch', { name: 'In stock only' }).click();
  await sheet.getByRole('button', { name: /^Show \d+ dish/ }).click();
  await expect(page.getByRole('button', { name: 'Filter, 1 on' })).toBeVisible();
});
