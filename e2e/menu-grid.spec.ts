import { expect, test, type Page } from '@playwright/test';
import { signIn } from './signIn';

// The owner's Menu page as a grid of dish cards (Clarke, 9 Dec 2026), on the mock: the Register's
// category tiles, the on-the-menu switch on each card, Filter, the ☰ menu, Publish / View menu in
// the header, and the dish drawer.

test.use({ viewport: { width: 1440, height: 900 } });

const dishes = (page: Page) => page.getByRole('button', { name: /^Edit / });
const openMenu = async (page: Page, action: string) => {
  await page.getByRole('button', { name: 'More menu actions', exact: true }).click();
  await page.getByRole('menuitem', { name: action, exact: true }).click();
};

test.beforeEach(async ({ page }) => {
  await signIn(page, 'Ama', { wide: true });
  await page.goto('/owner/menu', { waitUntil: 'domcontentloaded' });
  await expect(dishes(page).first()).toBeVisible({ timeout: 30_000 });
});

test('no previews and no venue pill; a published menu offers View menu', async ({ page }) => {
  await expect(page.getByText('Walk-in', { exact: true })).toHaveCount(0);
  await expect(page.getByRole('button', { name: /^Location: / })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'View menu', exact: true })).toBeVisible();
});

test('unpublish from the ☰ menu, then Publish menu puts it back', async ({ page }) => {
  await openMenu(page, 'Unpublish menu');
  await page.getByRole('button', { name: 'Unpublish menu', exact: true }).last().click();
  const publish = page.getByRole('button', { name: 'Publish menu', exact: true });
  await expect(publish).toBeVisible();
  await publish.click();
  await expect(page.getByRole('button', { name: 'View menu', exact: true })).toBeVisible();
});

test('a category tile shows only its dishes', async ({ page }) => {
  const all = await dishes(page).count();
  await page.getByRole('radio', { name: /^Drinks, \d+ dish(es)?$/ }).click();
  await expect(page.getByRole('button', { name: 'Edit Sobolo' })).toBeVisible();
  await expect.poll(() => dishes(page).count()).toBeLessThan(all);
});

test('the switch on a card takes the dish off the menu, and Filter finds it', async ({ page }) => {
  await page.getByRole('switch', { name: 'Sobolo on the menu' }).click();
  await expect(page.getByText('Sold out', { exact: true }).first()).toBeVisible();

  await page.getByRole('button', { name: 'Filter', exact: true }).click();
  await page.getByRole('radio', { name: /^Sold out · \d+$/ }).click();
  await page.getByRole('button', { name: /^Show \d+ dish/ }).click();
  await expect(page.getByRole('button', { name: 'Edit Sobolo' })).toBeVisible();
  await expect(dishes(page)).toHaveCount(1);
});

test('Add dish and editing a dish open the drawer over the menu', async ({ page }) => {
  await page.getByRole('button', { name: 'Add dish', exact: true }).first().click();
  await expect(page.getByRole('button', { name: 'Choose photo' })).toBeVisible();
  await page.getByRole('button', { name: 'Close', exact: true }).last().click();
  await expect(page.getByRole('button', { name: 'Choose photo' })).toHaveCount(0);

  await page.getByRole('button', { name: 'Edit Sobolo' }).click();
  await expect(page.getByRole('button', { name: 'Save dish', exact: true })).toBeVisible();
  await expect(page).toHaveURL(/\/owner\/menu$/);
});

test('Reorder dishes opens the drag sheet for a section', async ({ page }) => {
  await openMenu(page, 'Reorder dishes');
  await expect(page.getByText(/^Order of /)).toBeVisible();
});

test('dish cards sit directly on the canvas with CategoryRail chips and header FilterButton', async ({
  page,
}) => {
  // No POS white catalog panel wrapping Owner Menu dish cards.
  await expect(page.getByTestId('pos-menu-panel')).toHaveCount(0);

  const grid = page.getByTestId('owner-menu-grid');
  await expect(grid).toBeVisible();
  const cards = page.locator('[data-testid^="menu-dish-card-"]');
  await expect(cards.first()).toBeVisible();
  expect(await cards.count()).toBeGreaterThanOrEqual(2);

  // Neither owner-menu-grid nor any wrapper between it and the dish cards is a background card.
  const wrappers = await cards.first().evaluate((cardEl) => {
    const results: { bg: string; border: number }[] = [];
    let el = cardEl.parentElement;
    while (el) {
      const cs = getComputedStyle(el);
      results.push({ bg: cs.backgroundColor, border: parseFloat(cs.borderTopWidth) || 0 });
      if (el.getAttribute('data-testid') === 'owner-menu-grid') break;
      el = el.parentElement;
    }
    return results;
  });
  expect(wrappers.length).toBeGreaterThan(0);
  for (const w of wrappers) {
    expect(w.bg).toBe('rgba(0, 0, 0, 0)');
    expect(w.border).toBe(0);
  }

  // Each individual dish card has its own solid card surface and separated bounding box.
  const firstCardBg = await cards.nth(0).evaluate((el) => getComputedStyle(el).backgroundColor);
  expect(firstCardBg).not.toBe('rgba(0, 0, 0, 0)');

  const box1 = await cards.nth(0).boundingBox();
  const box2 = await cards.nth(1).boundingBox();
  expect(box1).not.toBeNull();
  expect(box2).not.toBeNull();
  const separatedHorizontally = box2!.x > box1!.x + box1!.width;
  const separatedVertically = box2!.y > box1!.y + box1!.height;
  expect(separatedHorizontally || separatedVertically).toBe(true);

  // Unified full-top rectangular food photo (not circular).
  const firstImage = page.locator('[data-testid^="menu-dish-image-"]').first();
  await expect(firstImage).toBeVisible();
  const radius = await firstImage.evaluate((el) =>
    parseFloat(getComputedStyle(el).borderTopLeftRadius),
  );
  expect(radius).toBeLessThan(32);

  // CategoryRail chips render icons + dish count badges and toggle aria-checked.
  const rail = page.getByRole('radiogroup', { name: 'Menu sections' });
  await expect(rail).toBeVisible();
  const allChip = rail.getByRole('radio', { name: /^All, \d+ dishes$/ });
  const drinksChip = rail.getByRole('radio', { name: /^Drinks, \d+ dish(es)?$/ });
  await expect(allChip).toHaveAttribute('aria-checked', 'true');
  await expect(allChip.locator('svg')).toHaveCount(1);
  await expect(drinksChip.locator('svg')).toHaveCount(1);
  expect((await drinksChip.innerText()).trim()).toMatch(/Drinks\s*\d+/);

  await drinksChip.click();
  await expect(drinksChip).toHaveAttribute('aria-checked', 'true');
  await expect(allChip).toHaveAttribute('aria-checked', 'false');

  // Header FilterButton shows count badge when a status filter is active.
  await page.getByRole('button', { name: 'Filter', exact: true }).click();
  await page.getByRole('radio', { name: /^Sold out · \d+$/ }).click();
  await page.getByRole('button', { name: /^Show \d+ dish/ }).click();
  const activeFilter = page.getByRole('button', { name: 'Filter, 1 on', exact: true });
  await expect(activeFilter).toBeVisible();
  await expect(activeFilter).toContainText('1');
});
