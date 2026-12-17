import type { Page } from '@playwright/test';

const CLERK_CDN = /\.clerk\.accounts\.dev\/npm\/@clerk\//;

/**
 * True only for external Clerk CDN script/chunk load blips during real-server E2E runs.
 * App errors on 127.0.0.1 / localhost are never ignored.
 */
export function isClerkCdnError(text: string, sourceUrl = ''): boolean {
  return CLERK_CDN.test(sourceUrl) || CLERK_CDN.test(text);
}

/** Collects uncaught page errors (and optionally console errors), excluding Clerk CDN blips. */
export function watchPageErrors(page: Page, options: { console?: boolean } = {}): string[] {
  const errors: string[] = [];
  page.on('pageerror', (error) => {
    if (!isClerkCdnError(error.message)) errors.push(error.message);
  });
  if (options.console) {
    page.on('console', (message) => {
      if (message.type() !== 'error') return;
      const text = message.text();
      if (!isClerkCdnError(text, message.location().url)) errors.push(text);
    });
  }
  return errors;
}
