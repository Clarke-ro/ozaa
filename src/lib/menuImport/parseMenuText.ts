import type { MenuImportItem } from '@/lib/api/types';

export type ParsedMenuResult = {
  format: 'csv' | 'text';
  items: MenuImportItem[];
};

const PRICE_PATTERN =
  /(?:[-–—:]\s*|\s+)(?:(?:gh[s₵]|₵|cedis?)\s*)?(\d+(?:,\d{3})*(?:\.\d{1,2})?)(?:\s*(?:gh[s₵]|₵|cedis?))?$/i;

const MISSING_PRICE_PATTERN = /[-–—:]\s*(?:market\s*price|tbd|ask|n\/a|\?+)\s*$/i;

function titleCase(value: string): string {
  const cleaned = value.replace(/^[*#_\-\s]+|[*#_\-:\s]+$/g, '').trim();
  if (!cleaned) return 'Mains';
  if (cleaned === cleaned.toUpperCase() && cleaned.length > 1) {
    return cleaned.toLowerCase().replace(/\b[a-z]/g, (ch) => ch.toUpperCase());
  }
  return cleaned;
}

function parsePriceToPesewas(raw: string): number | null {
  const cleaned = raw.replace(/(?:gh[s₵]|₵|cedis?|[^\d.,])/gi, '').replace(/,/g, '');
  if (!cleaned) return null;
  const amount = Number.parseFloat(cleaned);
  if (!Number.isFinite(amount) || amount < 0) return null;
  return Math.round(amount * 100);
}

/** Splits one CSV line while respecting quoted values and escaped double quotes. */
function splitCsvLine(line: string): string[] {
  const cells: string[] = [];
  let current = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i]!;
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
      continue;
    }
    if (ch === ',' && !inQuotes) {
      cells.push(current.trim());
      current = '';
      continue;
    }
    current += ch;
  }
  cells.push(current.trim());
  return cells;
}

function tryParseCsv(lines: string[]): MenuImportItem[] | null {
  if (lines.length < 2) return null;
  const header = splitCsvLine(lines[0]!).map((cell) => cell.toLowerCase());
  const nameIdx = header.findIndex((h) => ['name', 'item', 'dish', 'title'].includes(h));
  const priceIdx = header.findIndex((h) =>
    ['price', 'amount', 'cost', 'ghs', 'price_ghs'].includes(h),
  );
  if (nameIdx === -1 || priceIdx === -1) return null;

  const catIdx = header.findIndex((h) => ['category', 'section', 'group'].includes(h));
  const descIdx = header.findIndex((h) => ['description', 'details', 'notes'].includes(h));

  const items: MenuImportItem[] = [];
  for (let row = 1; row < lines.length; row += 1) {
    const cells = splitCsvLine(lines[row]!);
    const name = cells[nameIdx]?.trim() ?? '';
    if (!name) continue;
    const categoryName = catIdx >= 0 && cells[catIdx] ? titleCase(cells[catIdx]!) : 'Mains';
    const description = descIdx >= 0 && cells[descIdx] ? cells[descIdx]!.trim() : null;
    const pricePesewas = parsePriceToPesewas(cells[priceIdx] ?? '');

    items.push({
      key: `imp_row_${items.length + 1}`,
      categoryName,
      name,
      description,
      pricePesewas,
      dietary: [],
      modifierGroupKeys: [],
      confidence: pricePesewas === null ? 'low' : 'high',
      flagReason: pricePesewas === null ? 'Price missing or unclear' : null,
      duplicateOfItemId: null,
      mergeAction: 'create',
      sourceRef: `CSV row ${row + 1}`,
      selected: true,
    });
  }
  return items;
}

function isHeading(line: string): boolean {
  if (PRICE_PATTERN.test(line) || MISSING_PRICE_PATTERN.test(line)) return false;
  if (/^[*#\-–—]{1,3}\s*.+\s*[*#\-–—]{1,3}$/.test(line)) return true;
  if (line.endsWith(':') && line.length <= 40) return true;
  const letters = line.replace(/[^A-Za-z]/g, '');
  return letters.length >= 3 && letters === letters.toUpperCase() && line.length <= 36;
}

/**
 * Deterministic parser for pasted WhatsApp/Notes menu text and CSV files.
 * Keeps integer pesewas only and flags missing/unreadable prices instead of guessing 0.
 */
export function parseMenuText(raw: string): ParsedMenuResult {
  const lines = raw
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
  if (lines.length === 0) return { format: 'text', items: [] };

  const csvItems = tryParseCsv(lines);
  if (csvItems) return { format: 'csv', items: csvItems };

  const items: MenuImportItem[] = [];
  let categoryName = 'Mains';

  for (const line of lines) {
    if (isHeading(line)) {
      categoryName = titleCase(line);
      continue;
    }

    if (MISSING_PRICE_PATTERN.test(line)) {
      const name = line.replace(MISSING_PRICE_PATTERN, '').trim();
      if (!name) continue;
      items.push({
        key: `imp_txt_${items.length + 1}`,
        categoryName,
        name,
        description: null,
        pricePesewas: null,
        dietary: [],
        modifierGroupKeys: [],
        confidence: 'low',
        flagReason: 'Price missing — enter before saving',
        duplicateOfItemId: null,
        mergeAction: 'create',
        sourceRef: 'Pasted text',
        selected: true,
      });
      continue;
    }

    const match = PRICE_PATTERN.exec(line);
    if (match) {
      const name = line
        .slice(0, match.index)
        .replace(/[-–—:\s]+$/, '')
        .trim();
      const pricePesewas = parsePriceToPesewas(match[1] ?? '');
      if (!name) continue;
      items.push({
        key: `imp_txt_${items.length + 1}`,
        categoryName,
        name,
        description: null,
        pricePesewas,
        dietary: [],
        modifierGroupKeys: [],
        confidence: pricePesewas === null ? 'low' : 'high',
        flagReason: pricePesewas === null ? 'Price unclear — check amount' : null,
        duplicateOfItemId: null,
        mergeAction: 'create',
        sourceRef: 'Pasted text',
        selected: true,
      });
      continue;
    }

    // A plain line right after a dish without a price is usually its description.
    const previous = items[items.length - 1];
    if (previous && !previous.description && line.length <= 240) {
      previous.description = line;
    }
  }

  return { format: 'text', items };
}
