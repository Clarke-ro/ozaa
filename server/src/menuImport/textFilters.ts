const MAX_PESEWAS = 100_000_000;

const CURRENCY_PREFIX = /^(?:ghs|gh₵|gh¢|₵|¢|cedis?|ghc|ngn|₦|\$|usd|£|gbp|€|eur|kes|ksh|zar)\s*/i;
const CURRENCY_SUFFIX = /\s*(?:ghs|gh₵|gh¢|₵|¢|cedis?|ghc|ngn|₦|\$|usd|£|gbp|€|eur|kes|ksh|zar)$/i;
const HAS_CURRENCY = /(?:ghs|gh₵|gh¢|₵|¢|cedis?|ghc|ngn|₦|\$|usd|£|gbp|€|eur|kes|ksh|zar)/i;

const CURRENCY_TOKEN = '(?:ghs|gh₵|gh¢|₵|¢|ghc|ngn|₦|\\$|usd|£|gbp|€|eur|kes|ksh|zar)';
const CURRENCY_TAIL_TOKEN = '(?:ghs|cedis?|ghc|ngn|usd|gbp|eur|kes|ksh|zar)';
const NUM_TOKEN = '\\d[\\d,]*(?:\\.\\d{1,2})?';

// Matches a price that has either an explicit currency mark or a clear menu separator (-, :, |, .., ,, 2+ spaces).
export const STRICT_PRICE_TAIL = new RegExp(
  `(?:(?:[-–—:|•\\t]+|\\.{2,}|,\\s+|\\s{2,})\\s*(${CURRENCY_TOKEN}?\\s*${NUM_TOKEN}\\s*${CURRENCY_TAIL_TOKEN}?)|\\s+(${CURRENCY_TOKEN}\\s*${NUM_TOKEN}|${NUM_TOKEN}\\s*${CURRENCY_TAIL_TOKEN}))\\s*$`,
  'i',
);
// In pasted text, also allow a single space before a bare number (e.g. "Jollof 65").
const LOOSE_PRICE_TAIL = new RegExp(
  `(?:[-–—:|•\\t]+|\\.{2,}|,\\s+|\\s{2,}|\\s)\\s*(${CURRENCY_TOKEN}?\\s*${NUM_TOKEN}\\s*${CURRENCY_TAIL_TOKEN}?)\\s*$`,
  'i',
);

export const MISSING_PRICE_TAIL = /\s*[-–—:|]\s*(?:market\s*price|tbd|ask|n\/a|\?+)\s*$/i;
const HEADING_ONLY = /^[A-Za-z0-9 &/'’()-]{2,45}:?$/;
const LEADING_BULLET = /^(?:\d{1,3}[.)]\s+|[•▪▫◦●○◆◇★☆➤➢▸▹→\-*]+\s+)/;
const TRAILING_ICON_LIGATURE = /(?<=\d)[a-z]+_[a-z0-9_]+\.?$/i;
const ICON_LIGATURE_TOKEN = /^[a-z]+(?:_[a-z0-9]+)+$/i;
const TIME_RANGE = /\b\d{1,2}:\d{2}\s*(?:am|pm)?\s*[-–—]\s*\d{1,2}:\d{2}/i;
const PHONE_LINE = /^\+?\d[\d\s().-]{6,}$/;
const COPYRIGHT_OR_META =
  /(?:©|\bcopyright\b|\ball rights reserved\b|\bprivacy policy\b|\bterms of (?:use|service)\b|\bcookie|\bhttps?:\/\/|\bwww\.|\b\S+@\S+\.\S+)/i;

const UI_CHROME_WORDS = new Set([
  'menu',
  'home',
  'search',
  'cart',
  'bag',
  'checkout',
  'login',
  'log in',
  'sign in',
  'sign up',
  'register',
  'account',
  'profile',
  'person',
  'close',
  'back',
  'next',
  'previous',
  'filter',
  'filters',
  'sort',
  'all',
  'view all',
  'order',
  'order now',
  'add',
  'add to cart',
  'view cart',
  'loading',
  'new',
  'popular',
  'working hours',
  'opening hours',
  'phone number',
  'email',
  'address',
  'contact',
  'contact us',
  'about',
  'about us',
  'follow us',
  'watch',
  'schedule',
  'timer',
  'star',
  'favorite',
  'share',
  'mail',
  'phone',
  'call',
  'place',
  'restaurant',
  'store',
  'storefront',
  'info',
  'help',
  'edit',
  'delete',
  'check',
  'done',
  'clear',
  'refresh',
  'visibility',
  'lock',
  'bookmark',
  'flag',
  'report',
  'notifications',
  'settings',
  'language',
]);

/**
 * Parses a menu price string (e.g. "65", "GH₵65.50", "GHS 45", "₦ 6,500", "$12.50") into integer
 * minor units (pesewas/kobo/cents). Returns null when blank or unreadable.
 */
export function parseCediPrice(raw: string | null | undefined): number | null {
  if (!raw) return null;
  const cleaned = raw
    .trim()
    .replace(CURRENCY_PREFIX, '')
    .replace(CURRENCY_SUFFIX, '')
    .replaceAll(',', '')
    .trim();
  if (!/^\d+(?:\.\d{1,2})?$/.test(cleaned)) return null;
  const amount = Math.round(Number(cleaned) * 100);
  if (!Number.isFinite(amount) || amount < 0 || amount > MAX_PESEWAS) return null;
  return amount;
}

export function cleanLine(raw: string): string {
  return raw.trim().replace(LEADING_BULLET, '').replace(TRAILING_ICON_LIGATURE, '').trim();
}

export function isPlausibleMenuPrice(rawPrice: string): number | null {
  const hasCurrency = HAS_CURRENCY.test(rawPrice);
  const pesewas = parseCediPrice(rawPrice);
  if (pesewas === null || pesewas <= 0) return null;
  if (!hasCurrency) {
    const trimmed = rawPrice.trim().replaceAll(',', '');
    // Reject leading-zero codes like "0244", bare years like "2026", and phone-sized integers.
    if (/^0\d/.test(trimmed)) return null;
    const units = pesewas / 100;
    if (Number.isInteger(units) && units >= 1990 && units <= 2039) return null;
    if (units > 50_000) return null;
  }
  return pesewas;
}

export function isStandalonePriceLine(line: string): boolean {
  return isPlausibleMenuPrice(line) !== null;
}

export function isUiNoiseLine(line: string): boolean {
  if (!line || line.length < 2) return true;
  if (COPYRIGHT_OR_META.test(line) || PHONE_LINE.test(line) || TIME_RANGE.test(line)) return true;
  if (/\bloading\.{2,3}\b/i.test(line)) return true;
  const words = line
    .toLowerCase()
    .replace(/[.:!?]+$/g, '')
    .trim();
  if (UI_CHROME_WORDS.has(words)) return true;
  const tokens = line.split(/\s+/).filter(Boolean);
  if (tokens.some((tok) => ICON_LIGATURE_TOKEN.test(tok.replace(/[.,!?]+$/, '')))) return true;
  if (tokens.every((tok) => UI_CHROME_WORDS.has(tok.toLowerCase().replace(/[.:!?]+$/, '')))) {
    return true;
  }
  // SEO page titles like "PLATO Menu | Shawarma, Burgers, Pizza & More".
  if (line.includes(' | ') && /\b(?:menu|delivery|order online|more)\b/i.test(line)) return true;
  return false;
}

export function isHeadingLine(line: string): boolean {
  if (isUiNoiseLine(line) || isStandalonePriceLine(line)) return false;
  if (STRICT_PRICE_TAIL.test(line) || MISSING_PRICE_TAIL.test(line)) return false;
  if (!HEADING_ONLY.test(line)) return false;
  if (line.endsWith(':')) return true;
  // ALL CAPS or short 1-3 word title without punctuation looks like a section header.
  const letters = line.replace(/[^A-Za-z]/g, '');
  if (letters.length >= 3 && letters === letters.toUpperCase()) return true;
  return line.split(/\s+/).length <= 3 && !/[.,!?]/.test(line);
}

export function matchPriceTail(
  line: string,
  strict: boolean,
): { index: number; priceText: string; pricePesewas: number } | null {
  if (TIME_RANGE.test(line) || PHONE_LINE.test(line) || COPYRIGHT_OR_META.test(line)) return null;
  const regex = strict ? STRICT_PRICE_TAIL : LOOSE_PRICE_TAIL;
  const match = line.match(regex);
  if (!match || match.index === undefined) return null;
  const priceText = (match[1] ?? match[2] ?? '').trim();
  const pricePesewas = isPlausibleMenuPrice(priceText);
  if (pricePesewas === null) return null;
  return { index: match.index, priceText, pricePesewas };
}
