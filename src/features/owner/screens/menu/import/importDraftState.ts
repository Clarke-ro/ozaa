import type { MenuImportItem } from '@/lib/api/types';

export type ManualMenuRow = {
  id: string;
  category: string;
  name: string;
  price: string;
};

/** Formats integer pesewas into a clean editable input string ("65" or "45.50"). */
export function formatPesewasInput(pesewas: number | null): string {
  if (pesewas === null || !Number.isFinite(pesewas)) return '';
  return pesewas % 100 === 0 ? String(pesewas / 100) : (pesewas / 100).toFixed(2);
}

/** Parses an owner's typed price string into integer pesewas, or null if blank/invalid. */
export function parsePesewasInput(raw: string): number | null {
  const cleaned = raw.replace(/[^0-9.]/g, '').trim();
  if (!cleaned) return null;
  const amount = Number.parseFloat(cleaned);
  if (!Number.isFinite(amount) || amount < 0) return null;
  return Math.round(amount * 100);
}

/** Updates a draft row's price and clears its missing-price flag once valid. */
export function updateDraftItemPrice(item: MenuImportItem, rawPrice: string): MenuImportItem {
  const pricePesewas = parsePesewasInput(rawPrice);
  if (pricePesewas === null) {
    return {
      ...item,
      pricePesewas: null,
      confidence: 'low',
      flagReason: item.flagReason ?? 'Price missing',
    };
  }
  return {
    ...item,
    pricePesewas,
    confidence: 'high',
    flagReason: null,
  };
}

/** Cycles smart-merge action cleanly on tap. */
export function cycleMergeAction(
  current: MenuImportItem['mergeAction'],
  hasDuplicate: boolean,
): MenuImportItem['mergeAction'] {
  if (!hasDuplicate) return current === 'skip' ? 'create' : 'skip';
  if (current === 'update') return 'create';
  if (current === 'create') return 'skip';
  return 'update';
}

const escapeCsv = (value: string) => `"${value.replace(/"/g, '""')}"`;

/** Converts filled manual quick-entry rows into deterministic CSV text for the import pipeline. */
export function manualRowsToText(rows: readonly ManualMenuRow[]): string {
  const valid = rows.filter((row) => row.name.trim().length > 0);
  if (valid.length === 0) return '';
  const lines = ['Category,Name,Price'];
  for (const row of valid) {
    const category = row.category.trim() || 'Mains';
    const name = row.name.trim();
    const price = row.price.trim();
    lines.push(`${escapeCsv(category)},${escapeCsv(name)},${price}`);
  }
  return lines.join('\n');
}

/** Normalizes owner-typed menu links (adds https:// or upgrades http://) and rejects invalid URLs. */
export function normalizeWebsiteUrl(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed || /\s/.test(trimmed)) return null;
  const withScheme = /^https?:\/\//i.test(trimmed)
    ? trimmed.replace(/^http:\/\//i, 'https://')
    : `https://${trimmed}`;
  try {
    const parsed = new URL(withScheme);
    if (parsed.protocol !== 'https:') return null;
    if (!parsed.hostname.includes('.') || parsed.hostname.endsWith('.')) return null;
    return parsed.href;
  } catch {
    return null;
  }
}
