import { expect, test } from '@playwright/test';

const shots = [
  ['/dev/ui', 'gallery'],
  ['/mamas-kitchen/t/12?k=demo', 'home-mamas'],
  ['/bean-there/t/4?k=demo', 'home-bean'],
  ['/auntie-akos/t/7?k=demo', 'home-akos'],
  ['/mamas-kitchen/menu', 'menu'],
  ['/mamas-kitchen/wifi', 'wifi'],
  ['/mamas-kitchen/loyalty', 'loyalty'],
  ['/mamas-kitchen/review', 'review'],
  ['/mamas-kitchen/play', 'game'],
  ['/owner/login', 'owner-login'],
] as const;

test('root goes straight to owner sign in with no landing page in between', async ({ page }) => {
  await page.goto('/');
  await expect(page).toHaveURL(/\/owner\/login$/);
  await expect(page.getByText('Owner sign in')).toBeVisible();
  await expect(page.getByText('Scan the code on your table')).toHaveCount(0);
  await expect(page.getByRole('button', { name: "Open Mama's Kitchen" })).toHaveCount(0);
});

for (const [path, name] of shots) {
  test(`screenshot ${name}`, async ({ page }) => {
    await page.goto(path, { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(1500);
    await page.screenshot({ path: `test-results/${name}.png`, fullPage: false });
  });
}
