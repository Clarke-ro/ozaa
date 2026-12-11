// Generated from src/lib/tableLink.ts by scripts/sync-server-shared.mjs. Do not edit here.
/**
 * The address a table's QR code holds: the venue's table page on the site the app runs on
 * (EXPO_PUBLIC_SITE_URL), with the table's secret key, e.g.
 * https://cravins-app.vercel.app/mamas-kitchen/t/12?k=KEY. Scanning it starts a table visit. The
 * key is what proves the guest is at the table: table codes alone are easy to guess. The venue's
 * own link (/slug) is online ordering instead.
 */
export function tableLink(siteUrl: string, slug: string, code: string, key: string): string {
  return `${siteUrl.replace(/\/+$/, '')}/${slug}/t/${encodeURIComponent(code)}?k=${encodeURIComponent(key)}`;
}

// Keys are URL-safe base64. Anything else in ?k= is not a key, so it is not sent on.
const TABLE_KEY = /^[A-Za-z0-9_-]{1,64}$/;

/** The table key from the page address (?k=…), or null when there is none or it looks wrong. */
export function tableKeyFromLink(k: string | string[] | undefined): string | null {
  const value = Array.isArray(k) ? k[0] : k;
  return value && TABLE_KEY.test(value) ? value : null;
}
