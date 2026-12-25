export type ExtractedWebsite = {
  text: string;
  sourceKind: 'jsonld' | 'embedded_json' | 'html';
  looksLikeSpaShell: boolean;
};

function decodeEntities(text: string): string {
  return text
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&nbsp;/gi, ' ')
    .replace(/&#x([0-9a-f]+);/gi, (_, hex: string) => {
      const n = Number.parseInt(hex, 16);
      return Number.isFinite(n) && n > 0 && n <= 0x10ffff ? String.fromCodePoint(n) : '';
    })
    .replace(/&#(\d+);/g, (_, code: string) => {
      const n = Number(code);
      return Number.isFinite(n) && n > 0 && n <= 0x10ffff ? String.fromCodePoint(n) : '';
    });
}

function asArray(val: unknown): unknown[] {
  if (Array.isArray(val)) return val;
  return val == null ? [] : [val];
}

function readOfferPrice(offers: unknown): string | null {
  for (const offer of asArray(offers)) {
    if (!offer || typeof offer !== 'object') continue;
    const rec = offer as Record<string, unknown>;
    const raw = rec.price ?? rec.lowPrice;
    if (typeof raw === 'number' && Number.isFinite(raw) && raw > 0) return String(raw);
    if (typeof raw === 'string' && raw.trim()) return raw.trim();
  }
  return null;
}

/** Pulls structured Menu / MenuSection / MenuItem / Product entries from JSON-LD script tags. */
function extractJsonLdMenuLines(html: string): string[] {
  const lines: string[] = [];
  const visited = new Set<unknown>();

  const collectMenuItem = (item: Record<string, unknown>, requirePrice = false) => {
    const name = typeof item.name === 'string' ? item.name.trim() : '';
    if (!name) return;
    const desc = typeof item.description === 'string' ? item.description.trim() : '';
    const price = readOfferPrice(item.offers);
    if (requirePrice && !price) return;
    const label = desc ? `${name} — ${desc}` : name;
    lines.push(price ? `${label} - ${price}` : `${label} - TBD`);
  };

  const walk = (node: unknown) => {
    if (!node || typeof node !== 'object' || visited.has(node)) return;
    visited.add(node);
    if (Array.isArray(node)) {
      for (const child of node) walk(child);
      return;
    }
    const rec = node as Record<string, unknown>;
    const types = asArray(rec['@type']).map((t) => String(t).toLowerCase());
    if (types.some((t) => t.endsWith('menusection'))) {
      if (typeof rec.name === 'string' && rec.name.trim()) lines.push(`${rec.name.trim()}:`);
      for (const item of asArray(rec.hasMenuItem)) {
        if (item && typeof item === 'object') collectMenuItem(item as Record<string, unknown>);
      }
      for (const sub of asArray(rec.hasMenuSection)) walk(sub);
      return;
    }
    if (types.some((t) => t.endsWith('menuitem'))) {
      collectMenuItem(rec);
      return;
    }
    if (types.some((t) => t.endsWith('product'))) {
      collectMenuItem(rec, true);
      return;
    }
    for (const key of ['@graph', 'hasMenu', 'hasMenuSection', 'hasMenuItem', 'mainEntity']) {
      if (rec[key]) walk(rec[key]);
    }
  };

  for (const match of html.matchAll(
    /<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi,
  )) {
    try {
      walk(JSON.parse(match[1] ?? ''));
    } catch {
      // Ignore malformed third-party JSON-LD blocks.
    }
  }
  return lines;
}

function readNextItem(node: unknown): { name: string; desc: string; price: string } | null {
  if (!node || typeof node !== 'object' || Array.isArray(node)) return null;
  const rec = node as Record<string, unknown>;
  const rawName =
    typeof rec.name === 'string' ? rec.name : typeof rec.title === 'string' ? rec.title : '';
  const name = rawName.trim();
  if (name.length < 2 || name.length > 100) return null;
  const rawPrice = rec.price ?? rec.unitPrice ?? rec.basePrice;
  let price: string | null = null;
  if (typeof rawPrice === 'number' && Number.isFinite(rawPrice) && rawPrice > 0) {
    price = String(rawPrice);
  } else if (
    typeof rawPrice === 'string' &&
    /^\s*[\d,.]+\s*$/.test(rawPrice) &&
    Number(rawPrice.replaceAll(',', '')) > 0
  ) {
    price = rawPrice.trim();
  }
  if (!price) return null;
  const desc = typeof rec.description === 'string' ? rec.description.trim().slice(0, 240) : '';
  return { name, desc, price };
}

/** Pulls menu sections and dishes from Next.js __NEXT_DATA__ hydration JSON when present. */
function extractNextDataMenuLines(html: string): string[] {
  const match = html.match(/<script[^>]*id=["']__NEXT_DATA__["'][^>]*>([\s\S]*?)<\/script>/i);
  if (!match?.[1]) return [];
  let root: unknown;
  try {
    root = JSON.parse(match[1]);
  } catch {
    return [];
  }

  const lines: string[] = [];
  let dishCount = 0;
  let visitedCount = 0;
  const visited = new Set<unknown>();
  const CHILD_ARRAY_KEYS = ['items', 'menuItems', 'products', 'dishes'];

  const walk = (node: unknown) => {
    if (
      !node ||
      typeof node !== 'object' ||
      visited.has(node) ||
      visitedCount > 5_000 ||
      dishCount >= 400
    ) {
      return;
    }
    visited.add(node);
    visitedCount += 1;
    if (Array.isArray(node)) {
      const items = node.map(readNextItem).filter((x): x is NonNullable<typeof x> => x !== null);
      if (items.length >= 2 && items.length >= node.length / 2) {
        for (const item of items) {
          lines.push(
            item.desc
              ? `${item.name} — ${item.desc} - ${item.price}`
              : `${item.name} - ${item.price}`,
          );
          dishCount += 1;
        }
        return;
      }
      for (const child of node) walk(child);
      return;
    }

    const rec = node as Record<string, unknown>;
    const sectionName =
      typeof rec.name === 'string'
        ? rec.name.trim()
        : typeof rec.title === 'string'
          ? rec.title.trim()
          : '';
    if (sectionName && sectionName.length <= 60) {
      for (const key of CHILD_ARRAY_KEYS) {
        const arr = rec[key];
        if (!Array.isArray(arr) || arr.length === 0) continue;
        const items = arr.map(readNextItem).filter((x): x is NonNullable<typeof x> => x !== null);
        if (items.length >= 1 && items.length >= arr.length / 2) {
          lines.push(`${sectionName}:`);
          for (const item of items) {
            lines.push(
              item.desc
                ? `${item.name} — ${item.desc} - ${item.price}`
                : `${item.name} - ${item.price}`,
            );
            dishCount += 1;
          }
          return;
        }
      }
    }
    for (const val of Object.values(rec)) walk(val);
  };

  walk(root);
  return dishCount >= 2 ? lines : [];
}

function htmlFragmentToLines(fragment: string): string {
  const withoutNoise = fragment
    .replace(/<head[\s\S]*?<\/head>/gi, '\n')
    .replace(/<script[\s\S]*?<\/script>/gi, '\n')
    .replace(/<style[\s\S]*?<\/style>/gi, '\n')
    .replace(/<noscript[\s\S]*?<\/noscript>/gi, '\n')
    .replace(/<svg[\s\S]*?<\/svg>/gi, '\n')
    .replace(/<template[\s\S]*?<\/template>/gi, '\n')
    .replace(/<nav[\s\S]*?<\/nav>/gi, '\n')
    .replace(/<header[\s\S]*?<\/header>/gi, '\n')
    .replace(/<footer[\s\S]*?<\/footer>/gi, '\n')
    .replace(/<aside[\s\S]*?<\/aside>/gi, '\n')
    .replace(/<form[\s\S]*?<\/form>/gi, '\n')
    .replace(/<button[\s\S]*?<\/button>/gi, '\n')
    .replace(/<select[\s\S]*?<\/select>/gi, '\n')
    .replace(/<dialog[\s\S]*?<\/dialog>/gi, '\n')
    .replace(/<mat-icon[\s\S]*?<\/mat-icon>/gi, ' ')
    .replace(/<(?:span|i|em)[^>]*aria-hidden=["']true["'][^>]*>[\s\S]*?<\/(?:span|i|em)>/gi, ' ')
    .replace(
      /<(?:span|i|em)[^>]*class=["'][^"']*(?:material-icons|material-symbols|fa-|bi-|lucide)[^"']*["'][^>]*>[\s\S]*?<\/(?:span|i|em)>/gi,
      ' ',
    )
    .replace(/<!--[\s\S]*?-->/g, '\n');

  const withBreaks = withoutNoise
    .replace(/<\/?(?:h[1-6]|p|div|li|tr|br|section|article|dt|dd)[^>]*>/gi, '\n')
    .replace(/<\/?(?:td|th)[^>]*>/gi, '  ')
    .replace(/<[^>]+>/g, ' ');

  return decodeEntities(withBreaks)
    .split('\n')
    .map((line) => line.replace(/[ \t]{2,}/g, '  ').trim())
    .filter(Boolean)
    .join('\n');
}

function detectSpaShell(rawHtml: string, cleanText: string): boolean {
  const hasJsBundle = /<script[^>]+(?:src=|type=["']module["'])/i.test(rawHtml);
  if (!hasJsBundle) return false;
  if (cleanText.length < 40) return true;
  if (cleanText.length < 250) {
    if (/<noscript[^>]*>[\s\S]*?(?:javascript|enable js|browser)/i.test(rawHtml)) return true;
    if (/<div[^>]+id=["'](?:root|app|__next|__nuxt)["'][^>]*>\s*<\/div>/i.test(rawHtml))
      return true;
    if (/\bloading\.{2,3}\b/i.test(rawHtml)) return true;
  }
  return false;
}

/**
 * Extracts clean menu text from website HTML: tries schema.org JSON-LD and Next.js hydration
 * data first, then strips page chrome (<head>, <nav>, <header>, <footer>, buttons, icon fonts)
 * and flags client-side JavaScript app shells so the server never turns loading screens into dishes.
 */
export function extractWebsiteMenu(html: string): ExtractedWebsite {
  const jsonLd = extractJsonLdMenuLines(html);
  if (jsonLd.length > 0) {
    return { text: jsonLd.join('\n'), sourceKind: 'jsonld', looksLikeSpaShell: false };
  }

  const nextData = extractNextDataMenuLines(html);
  if (nextData.length > 0) {
    return { text: nextData.join('\n'), sourceKind: 'embedded_json', looksLikeSpaShell: false };
  }

  const mainMatch = html.match(/<main[^>]*>([\s\S]*?)<\/main>/i);
  const mainText = mainMatch?.[1] ? htmlFragmentToLines(mainMatch[1]) : '';
  const text = mainText.length >= 60 ? mainText : htmlFragmentToLines(html);

  return {
    text,
    sourceKind: 'html',
    looksLikeSpaShell: detectSpaShell(html, text),
  };
}

/** Convenience wrapper returning the extracted text string for a website HTML document. */
export function htmlToMenuText(html: string): string {
  return extractWebsiteMenu(html).text;
}
