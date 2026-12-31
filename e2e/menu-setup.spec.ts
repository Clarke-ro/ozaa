import { expect, test, type Page } from '@playwright/test';
import { REAL_SERVER, signIn } from './signIn';
import { SERVER } from './tags';

// End-to-end coverage for the Menu Setup System:
// 1. Menu Import (3 methods, paste text with missing price -> Review -> Save to menu) [@server]
// 2. Photo Studio (Clean cutout, Before/After stage, Revert to original) [mock]
// 3. Four Guest Menu Designs in Branding -> guest menu rendering + restore [@server]
// 4. Print PDF menu (Editorial + A5 + QR code HTML output) [@server]

test.use({ viewport: { width: 1440, height: 900 } });

const dishes = (page: Page) => page.getByRole('button', { name: /^Edit / });

async function openOwnerMenu(page: Page) {
  await signIn(page, 'Ama', { wide: true });
  await page.goto('/owner/menu', { waitUntil: 'domcontentloaded' });
  await expect(dishes(page).first()).toBeVisible({ timeout: 30_000 });
}

test(
  'menu import: 3 options, paste text with a missing price, fix in review and save',
  SERVER,
  async ({ page, browser, baseURL }) => {
    await openOwnerMenu(page);

    await page.getByRole('button', { name: 'Import menu', exact: true }).click();
    await expect(page.getByText('Add your menu', { exact: true })).toBeVisible();

    // Clean drawer opens directly on the Import or snap menu card with minimal tabs (Website link hidden).
    await expect(page.getByText('Import or snap menu', { exact: true })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Choose files', exact: true })).toBeVisible();
    await expect(
      page.getByRole('button', { name: 'Snap printed menu', exact: true }),
    ).toBeVisible();
    await expect(page.getByRole('radio', { name: 'File', exact: true })).toBeVisible();
    await expect(page.getByRole('radio', { name: /Website link/ })).toHaveCount(0);
    const textTab = page.getByRole('radio', { name: 'Text', exact: true });
    await expect(textTab).toBeVisible();
    await textTab.click();

    const dishA = 'Red Red Special';
    const dishB = 'Crispy Yam Balls';

    await page
      .getByRole('textbox', { name: 'Paste text', exact: true })
      .fill(`SPECIALS\n${dishA} - GH₵ 48\n${dishB} - TBD`);
    await page.getByRole('button', { name: 'Read text', exact: true }).click();

    // Review screen flags the dish missing a price until the owner fills it in.
    await expect(page.getByText('Review dishes', { exact: true })).toBeVisible({ timeout: 20_000 });
    await expect(page.getByText('Enter 1 missing price before saving.')).toBeVisible();
    await page.getByRole('textbox', { name: `Price for ${dishB}`, exact: true }).fill('32');

    const saveBtn = page.getByRole('button', { name: 'Save 2 dishes', exact: true });
    await expect(saveBtn).toBeEnabled();
    await saveBtn.click();

    await expect(page.getByRole('button', { name: `Edit ${dishA}` })).toBeVisible({
      timeout: 20_000,
    });
    await expect(page.getByRole('button', { name: `Edit ${dishB}` })).toBeVisible();

    // On the real server, verify a fresh guest phone sees the newly imported dishes from Postgres.
    if (REAL_SERVER) {
      const guestContext = await browser.newContext({
        baseURL,
        viewport: { width: 390, height: 844 },
      });
      try {
        const guestPage = await guestContext.newPage();
        await guestPage.goto('/mamas-kitchen/menu', { waitUntil: 'domcontentloaded' });
        await expect(guestPage.getByText(dishA, { exact: true }).first()).toBeVisible({
          timeout: 20_000,
        });
        await expect(guestPage.getByText(dishB, { exact: true }).first()).toBeVisible();
      } finally {
        await guestContext.close();
      }
    }
  },
);

test(
  'menu import: quick manual grid parses CSV cleanly and saves to menu',
  SERVER,
  async ({ page }) => {
    await openOwnerMenu(page);

    await page.getByRole('button', { name: 'Import menu', exact: true }).click();
    await page.getByRole('radio', { name: 'Text', exact: true }).click();
    await page.getByRole('radio', { name: 'Quick manual', exact: true }).click();

    await page.getByRole('textbox', { name: 'Dish', exact: true }).first().fill('Grilled Tilapia');
    await page.getByRole('textbox', { name: 'Price', exact: true }).first().fill('85');
    await page.getByRole('button', { name: 'Review dishes', exact: true }).click();

    await expect(page.getByText('Review dishes', { exact: true })).toBeVisible({ timeout: 20_000 });
    await expect(page.getByRole('textbox', { name: 'Name', exact: true })).toHaveValue(
      'Grilled Tilapia',
    );
    const saveBtn = page.getByRole('button', { name: 'Save 1 dish', exact: true });
    await expect(saveBtn).toBeEnabled();
    await saveBtn.click();

    await expect(page.getByRole('button', { name: 'Edit Grilled Tilapia' })).toBeVisible({
      timeout: 20_000,
    });
  },
);

test('food photos from gallery open DishDrawer queue directly without OCR and keep AI cleanup off by default', async ({
  page,
}) => {
  // Minimal 1x1 valid PNG bytes for two food photos.
  const tinyPng = Buffer.from(
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
    'base64',
  );
  await openOwnerMenu(page);

  await page.getByRole('button', { name: 'Import menu', exact: true }).click();
  const [chooser] = await Promise.all([
    page.waitForEvent('filechooser'),
    page.getByRole('button', { name: /Upload food photos from gallery/ }).click(),
  ]);
  await chooser.setFiles([
    { name: 'banku-tilapia.png', mimeType: 'image/png', buffer: tinyPng },
    { name: 'IMG_4821.png', mimeType: 'image/png', buffer: tinyPng },
  ]);

  // Opens DishDrawer straight away (never "Reading your menu"), pre-fills meaningful filename,
  // shows Photo 1 of 2 queue, and keeps Clean photo with AI OFF by default.
  await expect(page.getByText('Photo 1 of 2', { exact: true })).toBeVisible({ timeout: 15_000 });
  await expect(page.getByText('Reading your menu')).toHaveCount(0);
  await expect(page.getByRole('textbox', { name: 'Name', exact: true })).toHaveValue(
    'Banku Tilapia',
  );
  const aiSwitch = page.getByRole('switch', { name: /Clean photo with AI/ });
  await expect(aiSwitch).toBeVisible();
  await expect(aiSwitch).toHaveAttribute('aria-checked', 'false');

  await page.getByRole('textbox', { name: /Price/ }).first().fill('90');
  await page.getByRole('button', { name: 'Save & next', exact: true }).click();

  // Advances automatically to photo 2 (camera filename IMG_4821 stays blank, not junk text).
  await expect(page.getByRole('textbox', { name: 'Name', exact: true })).toHaveValue('', {
    timeout: 15_000,
  });
  await page.getByRole('textbox', { name: 'Name', exact: true }).fill('Pepper Snail');
  await page.getByRole('textbox', { name: /Price/ }).first().fill('70');
  await page.getByRole('button', { name: 'Add dish', exact: true }).last().click();

  await expect(page.getByRole('button', { name: 'Edit Banku Tilapia' })).toBeVisible({
    timeout: 20_000,
  });
  await expect(page.getByRole('button', { name: 'Edit Pepper Snail' })).toBeVisible();
});

test('photo studio: clean a dish cutout, inspect studio view, then revert to original', async ({
  page,
}) => {
  await openOwnerMenu(page);

  await page.getByRole('button', { name: 'Photo Studio', exact: true }).click();
  await expect(page.getByRole('button', { name: /^Clean all \(\d+\)$/ })).toBeVisible();

  // Clean one dish from the stage and verify allowance + Revert appear once cleaned.
  await page.getByRole('button', { name: 'Clean cutout', exact: true }).click();
  const revertBtn = page.getByRole('button', { name: 'Revert to original', exact: true });
  await expect(revertBtn).toBeVisible({ timeout: 20_000 });
  await expect(page.getByText(/cutouts · \d+ studio retouches left this month/)).toBeVisible();
  await expect(page.getByRole('radio', { name: 'Studio', exact: true })).toBeVisible();

  // Reverting restores the dish and hides the Revert button.
  await revertBtn.click();
  await expect(revertBtn).toHaveCount(0, { timeout: 15_000 });
});

test(
  'menu templates: pick Clean List in Branding, preview both channels & devices, verify Website and Table menus, then restore Photo Grid',
  SERVER,
  async ({ page }) => {
    await signIn(page, 'Ama', { wide: true });
    await page.goto('/owner/branding', { waitUntil: 'domcontentloaded' });

    const photoGrid = page.getByRole('radio', { name: 'Photo Grid', exact: true });
    const cleanList = page.getByRole('radio', { name: 'Clean List', exact: true });
    const classicSheet = page.getByRole('radio', { name: 'Classic Sheet', exact: true });
    const signatureCard = page.getByRole('radio', { name: 'Signature Card', exact: true });

    await expect(photoGrid).toBeVisible({ timeout: 30_000 });
    await expect(cleanList).toBeVisible();
    await expect(classicSheet).toBeVisible();
    await expect(signatureCard).toBeVisible();

    let changed = false;
    try {
      await cleanList.click();
      await expect(
        page.getByText('Website menu opens straight into Clean List.', { exact: true }),
      ).toBeVisible();

      // Switch preview to Table menu: Step 1 always keeps the Table home first list page.
      await page.getByRole('radio', { name: 'Table menu', exact: true }).click();
      await expect(
        page.getByText('Table QR opens your Table home list first, then opens Clean List.', {
          exact: true,
        }),
      ).toBeVisible();
      await expect(page.getByRole('heading', { name: 'At your table', exact: true })).toBeVisible();

      // Step 2 previews the chosen template inside the mobile-first frame with Table 12 & live URL.
      await page.getByRole('radio', { name: '2. Table menu', exact: true }).click();
      await expect(page.getByText('Table 12', { exact: true }).first()).toBeVisible();
      await expect(page.getByText('cravins.app/mamas-kitchen/menu', { exact: true })).toBeVisible();
      await expect(page.getByRole('radio', { name: 'List', exact: true })).toHaveAttribute(
        'aria-checked',
        'true',
      );
      await expect(page.getByRole('radio', { name: 'Grid', exact: true })).toBeVisible();

      await page.getByRole('button', { name: 'Save branding', exact: true }).click();
      await expect(page.getByText('Design saved. Guests see it now.', { exact: true })).toBeVisible(
        { timeout: 15_000 },
      );
      changed = true;

      // Website Menu renders Clean List directly on desktop web & mobile.
      await page.goto('/mamas-kitchen', { waitUntil: 'domcontentloaded' });
      await expect(page.getByText('Jollof & chicken', { exact: true }).first()).toBeVisible({
        timeout: 20_000,
      });

      // Table QR keeps its first list page, then opens Clean List on the Table Menu.
      await page.setViewportSize({ width: 390, height: 844 });
      await page.goto('/mamas-kitchen/t/12?k=demo', { waitUntil: 'domcontentloaded' });
      await expect(page.getByText('At your table', { exact: true })).toBeVisible({
        timeout: 20_000,
      });
      await page.getByRole('button', { name: /^Menu/ }).first().click();
      await expect(page.getByText('Table 12', { exact: true }).first()).toBeVisible({
        timeout: 20_000,
      });
      await expect(page.getByText('Jollof & chicken', { exact: true }).first()).toBeVisible();
      await expect(page.getByText('Mains', { exact: true }).first()).toBeVisible();
    } finally {
      if (changed) {
        await page.setViewportSize({ width: 1440, height: 900 });
        await page.goto('/owner/branding', { waitUntil: 'domcontentloaded' });
        await expect(photoGrid).toBeVisible({ timeout: 30_000 });
        if ((await photoGrid.getAttribute('aria-checked')) !== 'true') {
          await photoGrid.click();
          await page.getByRole('button', { name: 'Save branding', exact: true }).click();
          await expect(
            page.getByText('Design saved. Guests see it now.', { exact: true }),
          ).toBeVisible({ timeout: 15_000 });
        }
      }
    }
  },
);

test('starter menu templates: pick Café & Bakery in Add Menu and review pre-filled dishes', async ({
  page,
}) => {
  await openOwnerMenu(page);
  await page.getByRole('button', { name: 'Import menu', exact: true }).click();
  await page.getByRole('radio', { name: 'Templates', exact: true }).click();
  await page.getByRole('radio', { name: 'Café & Bakery', exact: true }).click();
  await page.getByRole('button', { name: 'Customize & add', exact: true }).click();

  await expect(page.getByText('Review dishes', { exact: true })).toBeVisible({ timeout: 20_000 });
  await expect(page.getByRole('button', { name: /^Save \d+ dishes$/ })).toBeEnabled();
});

test(
  'print PDF menu: generates Classic Sheet A5 HTML with venue QR code and triggers print',
  SERVER,
  async ({ page }) => {
    await page.addInitScript(() => {
      const captured = { html: '', printed: false };
      (window as unknown as { __printCapture?: typeof captured }).__printCapture = captured;
      window.open = (() => ({
        document: {
          images: [],
          write: (chunk: string) => {
            captured.html += chunk;
          },
          close: () => undefined,
        },
        focus: () => undefined,
        print: () => {
          captured.printed = true;
        },
      })) as unknown as typeof window.open;
    });

    await signIn(page, 'Ama', { wide: true });
    await page.goto('/owner/branding', { waitUntil: 'domcontentloaded' });

    const printBtn = page.getByRole('button', { name: 'Print PDF menu', exact: true });
    await expect(printBtn).toBeVisible({ timeout: 30_000 });
    await printBtn.click();

    await expect(page.getByText('Paper size', { exact: true })).toBeVisible();
    // Inside the sheet, switch template to Classic Sheet (editorial) and paper to A5.
    await page.getByRole('radio', { name: 'Classic Sheet', exact: true }).last().click();
    await page.getByRole('radio', { name: 'A5', exact: true }).click();
    await page.getByRole('button', { name: 'Print or save PDF', exact: true }).click();

    await expect
      .poll(() =>
        page.evaluate(
          () =>
            (window as unknown as { __printCapture?: { printed: boolean } }).__printCapture
              ?.printed ?? false,
        ),
      )
      .toBe(true);

    const html = await page.evaluate(
      () => (window as unknown as { __printCapture?: { html: string } }).__printCapture?.html ?? '',
    );
    expect(html).toContain('data-preset="editorial"');
    expect(html).toContain('data-paper="A5"');
    expect(html).toContain('Mama&#39;s Kitchen');
    expect(html).toContain('Jollof');
    expect(html).toContain('<svg');
  },
);
