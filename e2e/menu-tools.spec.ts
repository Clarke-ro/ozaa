import { expect, test, type Page } from '@playwright/test';
import { signIn } from './signIn';

// Mobile / narrow Menu tools: streamlined ☰ menu (Sections, Reorder dishes, Print PDF menu)
// and "sold out for a while" snooze inside DishDrawer, on the mock.
// Set SHOTS_DIR to also save screenshots for design review.
const shots = process.env.SHOTS_DIR;

async function shot(page: Page, name: string) {
  if (!shots) return;
  await page.waitForTimeout(400);
  const project = test.info().project.name;
  await page.screenshot({ path: `${shots}/${project ? `${project}-` : ''}${name}.png` });
}

test.beforeEach(async ({ page }) => {
  // Wide screens show the sidebar, where Overview is a button, not a tab.
  await signIn(page, 'Ama', { wide: (page.viewportSize()?.width ?? 0) >= 1024 });
  await page.goto('/owner/menu', { waitUntil: 'domcontentloaded' });
  await expect(page.getByRole('button', { name: /^Edit / }).first()).toBeVisible({
    timeout: 30_000,
  });
});

test('mobile menu overflow shows only Sections, Reorder dishes, and Print PDF menu', async ({
  page,
}) => {
  await page.getByRole('button', { name: 'More menu actions', exact: true }).click();
  await expect(page.getByRole('menuitem', { name: 'Sections', exact: true })).toBeVisible();
  await expect(page.getByRole('menuitem', { name: 'Reorder dishes', exact: true })).toBeVisible();
  await expect(page.getByRole('menuitem', { name: 'Print PDF menu', exact: true })).toBeVisible();

  // Removed clutter items stay out of the menu.
  await expect(page.getByRole('menuitem', { name: 'Change prices', exact: true })).toHaveCount(0);
  await expect(page.getByRole('menuitem', { name: 'Add-on groups', exact: true })).toHaveCount(0);
  await expect(page.getByRole('menuitem', { name: 'Photo Studio', exact: true })).toHaveCount(0);

  await page.getByRole('menuitem', { name: 'Sections', exact: true }).click();
  await expect(page.getByText('Mains', { exact: true }).first()).toBeVisible();
  await shot(page, 'sections-sheet');
});

test('sold out for a while: the dish says when it is back', async ({ page }) => {
  await page
    .getByRole('button', { name: /^Edit / })
    .first()
    .click();
  await page.getByText('Out of stock', { exact: true }).click();
  await page.getByText('2 hours', { exact: true }).click();
  await shot(page, 'dish-snooze');
  await page.getByRole('button', { name: 'Save dish', exact: true }).click();
  // After 22:00, two hours later is tomorrow, so the label adds the day ("Back Wed 00:29").
  await expect(page.getByText(/^Back (\w{3} )?\d\d:\d\d$/).first()).toBeVisible({
    timeout: 15_000,
  });
  await shot(page, 'menu-back-at');
});
