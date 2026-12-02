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

    await page.getByRole('button', { name: /^Add Jollof & chicken/ }).click();
    await page.getByRole('button', { name: /^Add Jollof & chicken/ }).click();
    await page.getByRole('button', { name: /^Add Sobolo/ }).click();
    await expect(page.getByLabel('2 in the order')).toBeVisible();

    if (!wide) await page.getByRole('button', { name: /3 items · Review order/ }).click();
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
  },
);
