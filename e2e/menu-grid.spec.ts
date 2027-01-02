import { expect, test, type Page } from '@playwright/test';
import { signIn } from './signIn';

// Owner Menu Studio E2E: clean 3-button header (Add dish, Import menu, Publish/Unpublish toggle),
// toggle-free single-line dish cards edited in DishDrawer, organized Filter + CategoryRail, and the
// right-hand collapsible Customize dock (with inline Reorder dishes) that collapses the dish grid.

test.use({ viewport: { width: 1440, height: 900 } });

const dishes = (page: Page) => page.getByRole('button', { name: /^Edit / });

test.beforeEach(async ({ page }) => {
  await signIn(page, 'Ama', { wide: true });
  await page.goto('/owner/menu', { waitUntil: 'domcontentloaded' });
  await expect(dishes(page).first()).toBeVisible({ timeout: 30_000 });
});

test('header shows Publish/Unpublish toggle without View menu, Photo Studio, or desktop hamburger', async ({
  page,
}) => {
  await expect(page.getByText('Walk-in', { exact: true })).toHaveCount(0);
  await expect(page.getByRole('button', { name: /^Location: / })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'View menu', exact: true })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Photo Studio', exact: true })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'More menu actions', exact: true })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Unpublish menu', exact: true })).toBeVisible();
});

test('header Publish / Unpublish button toggles between Unpublish menu and Publish menu', async ({
  page,
}) => {
  await page.getByRole('button', { name: 'Unpublish menu', exact: true }).click();
  await page.getByRole('button', { name: 'Unpublish menu', exact: true }).last().click();
  const publish = page.getByRole('button', { name: 'Publish menu', exact: true });
  await expect(publish).toBeVisible();
  await publish.click();
  await expect(page.getByRole('button', { name: 'Unpublish menu', exact: true })).toBeVisible();
});

test('a category tile shows only its dishes', async ({ page }) => {
  const all = await dishes(page).count();
  await page.getByRole('radio', { name: /^Drinks, \d+ dish(es)?$/ }).click();
  await expect(page.getByRole('button', { name: 'Edit Sobolo' })).toBeVisible();
  await expect.poll(() => dishes(page).count()).toBeLessThan(all);
});

test('marking a dish Sold out happens inside DishDrawer and Filter finds it', async ({ page }) => {
  // No inline toggle switches cluttering dish cards.
  await expect(page.getByRole('switch')).toHaveCount(0);

  await page.getByRole('button', { name: 'Edit Sobolo' }).click();
  await expect(page.getByRole('button', { name: 'Save dish', exact: true })).toBeVisible();
  await page.getByRole('radio', { name: 'Out of stock', exact: true }).click();
  await page.getByRole('button', { name: 'Save dish', exact: true }).click();
  await expect(page.getByText('Sold out', { exact: true }).first()).toBeVisible({
    timeout: 15_000,
  });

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

test('right-hand Customize dock expands inline Reorder & Templates while collapsing dishes', async ({
  page,
}) => {
  const dock = page.getByTestId('menu-studio-dock');
  await expect(dock).toBeVisible();

  // Clicking Reorder dishes collapses the dish grid onto the left and opens inline Reorder beside the preview.
  await dock.getByRole('button', { name: 'Reorder dishes', exact: true }).click();
  await expect(page.getByTestId('collapsed-dishes-rail')).toBeVisible();
  await expect(page.getByTestId('owner-menu-grid')).toHaveCount(0);
  await expect(page.getByTestId('menu-studio-pane-reorder')).toBeVisible();

  // Switching to Template and Brand inside the expanded dock shows full studio controls.
  await dock.getByRole('tab', { name: 'Template', exact: true }).click();
  await expect(page.getByTestId('menu-studio-pane-template')).toBeVisible();

  await dock.getByRole('tab', { name: 'Brand', exact: true }).click();
  await expect(page.getByTestId('menu-studio-pane-brand')).toBeVisible();

  // Clicking Show dishes on the collapsed left rail restores the dish grid cleanly.
  await page.getByRole('button', { name: 'Show dishes', exact: true }).click();
  await expect(page.getByTestId('owner-menu-grid')).toBeVisible();
  await expect(page.getByTestId('collapsed-dishes-rail')).toHaveCount(0);
});

test('dish cards sit directly on the canvas with CategoryRail chips and FilterButton', async ({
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

  // FilterButton shows count badge when a status filter is active.
  await page.getByRole('button', { name: 'Filter', exact: true }).click();
  await page.getByRole('radio', { name: /^Sold out · \d+$/ }).click();
  await page.getByRole('button', { name: /^Show \d+ dish/ }).click();
  const activeFilter = page.getByRole('button', { name: 'Filter, 1 on', exact: true });
  await expect(activeFilter).toBeVisible();
  await expect(activeFilter).toContainText('1');
});
