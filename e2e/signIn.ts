import { expect, type Page } from '@playwright/test';

/** True when this run uses the real server (playwright.server.config.ts), not the mock. */
export const REAL_SERVER = process.env.E2E_REAL_SERVER === '1';

/**
 * The demo staff (src/mocks/demo.ts). The mock signs them in by phone with the code 123456. On the
 * real server they are seeded by server/src/db/seedE2eStaff.ts and sign in with a Clerk test
 * email, which Clerk's development instance accepts with the code 424242 and never emails.
 */
const STAFF = {
  Ama: '024 000 0001',
  Kwesi: '024 000 0002',
  Yaw: '024 000 0003',
  Kojo: '024 000 0004',
  Akosua: '024 000 0005',
} as const;
export type DemoStaff = keyof typeof STAFF;

/** Signs in on the owner login page and waits for Overview (a tab on phones, the sidebar when wide). */
export async function signIn(page: Page, who: DemoStaff = 'Ama', options: { wide?: boolean } = {}) {
  const email = `${who.toLowerCase()}+clerk_test@example.com`;
  const code = page.getByRole('textbox', { name: 'Code', exact: true });
  const sendBtn = page.getByRole('button', { name: 'Send code', exact: true });

  if (REAL_SERVER) {
    // Clerk's development instance occasionally drops a request with 503/429 during back-to-back
    // E2E runs (40+ logins in a row). Retry cleanly on the login page before any test state changes.
    const transient = page.getByText(/Reference: send-(503-auth_unavailable|429-rate_limited)/);
    for (let attempt = 1; attempt <= 3; attempt += 1) {
      await page.goto('/owner/login', { waitUntil: 'domcontentloaded' });
      await page.getByRole('textbox', { name: 'Email', exact: true }).fill(email);
      await sendBtn.click();
      const outcome = await Promise.race([
        code.waitFor({ state: 'visible', timeout: 20_000 }).then(() => 'ready' as const),
        transient.waitFor({ state: 'visible', timeout: 20_000 }).then(() => 'retry' as const),
      ]).catch(() => 'retry' as const);
      if (outcome === 'ready') break;
      if (attempt < 3) await page.waitForTimeout(attempt * 2_000);
    }
  } else {
    await page.goto('/owner/login', { waitUntil: 'domcontentloaded' });
    await page.getByRole('textbox', { name: 'Phone number', exact: true }).fill(STAFF[who]);
    await sendBtn.click();
  }

  await expect(code).toBeVisible({ timeout: REAL_SERVER ? 5_000 : 30_000 });
  await code.fill(REAL_SERVER ? '424242' : '123456');
  await page.getByRole('button', { name: 'Enter', exact: true }).click();
  // Wide screens show Overview in the sidebar (a button), phones in the tab bar. Unless a test says,
  // work it out from the screen, so a test written for phones also runs on desktop.
  const wide = options.wide ?? (page.viewportSize()?.width ?? 0) >= 1024;
  await expect(
    page.getByRole(wide ? 'button' : 'tab', { name: 'Overview', exact: true }),
  ).toBeVisible({ timeout: 30_000 });
}
