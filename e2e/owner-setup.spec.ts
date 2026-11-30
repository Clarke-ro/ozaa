import { expect, test } from '@playwright/test';
import { signIn } from './signIn';
import { SERVER } from './tags';

// Setup (Clarke, 30 Nov 2026, as Chowdeck's onboarding): a "Get started" checklist, and each step
// opens on its own over it, one short question at a time. The menu, Wi-Fi and online payments can
// be skipped: guests can always pay in person.

test(
  'owner setup: the checklist, the menu step in two parts, and payments skipped',
  SERVER,
  async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));

    // Akosua runs Auntie Akos: set up except online payments, so she lands on the checklist.
    const wide = (page.viewportSize()?.width ?? 0) >= 1024;
    await signIn(page, 'Akosua', { wide });
    // Setup isn't in the menu; the owner reaches it from "Complete your setup" or a link.
    await page.goto('/owner/setup', { waitUntil: 'domcontentloaded' });

    await expect(page.getByRole('heading', { name: /^Set up Auntie Akos/ })).toBeVisible({
      timeout: 15_000,
    });
    await expect(page.getByText('4 of 5 done', { exact: true })).toBeVisible();
    // Setup stands alone: no tab bar to wander off into.
    await expect(page.getByRole('tab', { name: 'More', exact: true })).toHaveCount(0);
    await page.screenshot({ path: 'test-results/setup-hub.png' });

    // Menu (BUILD.md 5b.8): two short parts, then Save closes it.
    await page.getByRole('button', { name: 'Menu, Edit' }).click();
    await expect(page.getByText('Which sections does your menu have?')).toBeVisible();
    await expect(page.getByText('Menu · 1 of 2', { exact: true })).toBeVisible();
    await page.screenshot({ path: 'test-results/setup-menu.png' });
    await page.getByRole('button', { name: 'Continue', exact: true }).click();
    await expect(page.getByText('Add a few dishes')).toBeVisible();
    await page.getByRole('textbox', { name: 'Dish name' }).fill('Red red');
    await page.getByRole('textbox', { name: /^Price/ }).fill('35');
    await page.getByRole('button', { name: 'Add dish' }).click();
    await expect(page.getByRole('button', { name: 'Remove Red red' })).toBeVisible();
    await page.screenshot({ path: 'test-results/setup-dishes.png' });
    await page.getByRole('button', { name: 'Save', exact: true }).click();
    await expect(page.getByText('Add a few dishes')).toHaveCount(0, { timeout: 15_000 });

    // Payments: connect Paystack, or skip for now and keep paying in person.
    await page.getByRole('button', { name: 'Payments, Start' }).click();
    await expect(page.getByText('How guests pay')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Connect Paystack' })).toBeVisible();
    await page.getByRole('button', { name: 'Skip', exact: true }).click();
    await expect(page.getByText('4 of 5 done', { exact: true })).toBeVisible();

    expect(errors).toEqual([]);
  },
);
