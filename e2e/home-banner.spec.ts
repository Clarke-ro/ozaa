import { expect, test } from '@playwright/test';
import { SERVER } from './tags';

test.use({ permissions: ['clipboard-read', 'clipboard-write'] });

test(
  'the banner photo shows, share copies the venue link, and no language picker is shown',
  SERVER,
  async ({ page }) => {
    await page.goto('/mamas-kitchen/t/12?k=demo', { waitUntil: 'domcontentloaded' });
    await expect(page.getByText("Mama's Kitchen")).toBeVisible();

    const banner = page.getByRole('img', { name: "Mama's Kitchen" }).first();
    await expect(banner).toBeVisible();
    const box = await banner.boundingBox();
    expect(box?.height ?? 0).toBeGreaterThan(120);
    expect(box?.y ?? 99).toBeLessThan(5);

    await page.getByRole('button', { name: 'Share' }).click();
    await expect(page.getByText('Link copied')).toBeVisible();
    const copied = await page.evaluate(() => navigator.clipboard.readText());
    // The venue page only: a table link would let anyone join that table from anywhere.
    expect(copied).toMatch(/\/mamas-kitchen$/);

    // English-only build: no Language button in the banner, document stays LTR English.
    await expect(page.getByRole('button', { name: 'Language' })).toHaveCount(0);
    await expect(page.locator('html')).toHaveAttribute('dir', 'ltr');
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');

    await page.goto('/mamas-kitchen/menu');
    // It's on the menu and, as today's offer, in Special offers too.
    await expect(page.getByText('Jollof & chicken').first()).toBeVisible();
    await expect(page.getByText('GH₵65').first()).toBeVisible();
  },
);
