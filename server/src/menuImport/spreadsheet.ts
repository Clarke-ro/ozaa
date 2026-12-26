import { parseCediPrice, parsePlainTextMenu, type ParsedDraftItem } from './textParser.ts';
import { readZipEntries } from './zipRead.ts';

function decodeXml(text: string): string {
  return text
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'");
}

/** Splits CSV text into rows of cells, respecting RFC 4180 double-quoted fields. */
function parseCsvRows(csv: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let inQuotes = false;
  const text = csv.replace(/^\uFEFF/, '');

  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i]!;
    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          cell += '"';
          i += 1;
        } else {
          inQuotes = false;
        }
      } else {
        cell += ch;
      }
      continue;
    }
    if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(cell.trim());
      cell = '';
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && text[i + 1] === '\n') i += 1;
      row.push(cell.trim());
      if (row.some(Boolean)) rows.push(row);
      row = [];
      cell = '';
    } else {
      cell += ch;
    }
  }
  row.push(cell.trim());
  if (row.some(Boolean)) rows.push(row);
  return rows;
}

type Columns = {
  category: number;
  name: number;
  description: number;
  price: number;
  dietary: number;
  allergens: number;
};

const DIETARY_ALIASES: Record<string, 'vegetarian' | 'vegan' | 'gluten_free' | 'halal' | 'spicy'> =
  {
    vegetarian: 'vegetarian',
    veg: 'vegetarian',
    vegan: 'vegan',
    'plant based': 'vegan',
    'gluten free': 'gluten_free',
    glutenfree: 'gluten_free',
    gf: 'gluten_free',
    halal: 'halal',
    spicy: 'spicy',
    hot: 'spicy',
  };

const ALLERGEN_ALIASES: Record<string, string> = {
  celery: 'celery',
  gluten: 'gluten',
  wheat: 'gluten',
  crustacean: 'crustaceans',
  crustaceans: 'crustaceans',
  shellfish: 'crustaceans',
  shrimp: 'crustaceans',
  prawn: 'crustaceans',
  prawns: 'crustaceans',
  crab: 'crustaceans',
  egg: 'eggs',
  eggs: 'eggs',
  fish: 'fish',
  lupin: 'lupin',
  milk: 'milk',
  dairy: 'milk',
  lactose: 'milk',
  mollusc: 'molluscs',
  molluscs: 'molluscs',
  mustard: 'mustard',
  'tree nut': 'tree_nuts',
  'tree nuts': 'tree_nuts',
  nuts: 'tree_nuts',
  almond: 'tree_nuts',
  cashew: 'tree_nuts',
  peanut: 'peanuts',
  peanuts: 'peanuts',
  groundnut: 'peanuts',
  groundnuts: 'peanuts',
  sesame: 'sesame',
  soy: 'soya',
  soya: 'soya',
  soybean: 'soya',
  sulphite: 'sulphites',
  sulphites: 'sulphites',
  sulfite: 'sulphites',
  sulfites: 'sulphites',
};

/** Maps raw allergen labels to canonical Cravins allergen IDs while preserving custom allergens. */
export function normalizeAllergens(raw: readonly string[]): string[] {
  const out: string[] = [];
  const seen = new Set<string>();
  for (const entry of raw) {
    const cleaned = entry.trim().slice(0, 40);
    if (!cleaned) continue;
    const key = cleaned.toLowerCase().replace(/[_-]+/g, ' ').replace(/\s+/g, ' ').trim();
    const mapped = ALLERGEN_ALIASES[key] ?? cleaned;
    const dedupeKey = mapped.toLowerCase();
    if (seen.has(dedupeKey)) continue;
    seen.add(dedupeKey);
    out.push(mapped);
    if (out.length >= 20) break;
  }
  return out;
}

function splitTags(cell: string): string[] {
  return cell
    .split(/[,;|/]/)
    .map((s) => s.trim())
    .filter(Boolean);
}

function parseDietaryCell(cell: string): NonNullable<ParsedDraftItem['dietary']> {
  const out: NonNullable<ParsedDraftItem['dietary']> = [];
  for (const entry of splitTags(cell)) {
    const key = entry.toLowerCase().replace(/[_-]+/g, ' ').replace(/\s+/g, ' ').trim();
    const tag = DIETARY_ALIASES[key];
    if (tag && !out.includes(tag)) out.push(tag);
  }
  return out;
}

function detectColumns(header: string[]): Columns | null {
  const norm = header.map((h) =>
    h
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, ' ')
      .trim(),
  );
  const find = (re: RegExp) => norm.findIndex((h) => re.test(h));
  const name = find(/^(dish|dish name|item|item name|name|title|menu item)$/);
  const price = find(/^(price|price ghs|price cedis|cost|amount|ghs|rate)/);
  if (name < 0 && price < 0) return null;
  return {
    category: find(/^(category|section|group|type|course)$/),
    name: name >= 0 ? name : 0,
    description: find(/^(description|desc|details|notes|ingredients)$/),
    price,
    dietary: find(/^(diet|dietary|dietary tags|tags)$/),
    allergens: find(/^(allergen|allergens|allergy|allergies|contains)$/),
  };
}

function rowsToItems(rows: string[][], sourceRef: string): ParsedDraftItem[] {
  if (rows.length === 0) return [];
  const headerCols = detectColumns(rows[0]!);
  const start = headerCols ? 1 : 0;
  const cols: Columns = headerCols ?? {
    category: rows[0]!.length >= 3 ? 0 : -1,
    name: rows[0]!.length >= 3 ? 1 : 0,
    description: rows[0]!.length >= 4 ? 2 : -1,
    price: rows[0]!.length >= 2 ? rows[0]!.length - 1 : -1,
    dietary: -1,
    allergens: -1,
  };

  let lastCategory = 'Menu';
  const items: ParsedDraftItem[] = [];
  for (let i = start; i < rows.length; i += 1) {
    const r = rows[i]!;
    const rawCat = cols.category >= 0 ? (r[cols.category] ?? '').trim() : '';
    if (rawCat) lastCategory = rawCat.slice(0, 60);
    const name = (r[cols.name] ?? '').trim().slice(0, 100);
    if (!name) continue;
    const desc = cols.description >= 0 ? (r[cols.description] ?? '').trim().slice(0, 400) : '';
    const rawPrice = cols.price >= 0 ? (r[cols.price] ?? '') : '';
    const pricePesewas = parseCediPrice(rawPrice);
    const dietary = cols.dietary >= 0 ? parseDietaryCell(r[cols.dietary] ?? '') : [];
    const allergens =
      cols.allergens >= 0 ? normalizeAllergens(splitTags(r[cols.allergens] ?? '')) : [];

    items.push({
      categoryName: lastCategory,
      name,
      description: desc || null,
      pricePesewas,
      ...(dietary.length > 0 ? { dietary } : {}),
      ...(allergens.length > 0 ? { allergens } : {}),
      confidence: pricePesewas === null ? 'low' : 'high',
      flagReason: pricePesewas === null ? 'Price was missing' : null,
      sourceRef,
    });
  }
  return items;
}

/** Detects whether pasted/quick-manual text is structured CSV rather than free-form menu lines. */
export function looksLikeCsvMenu(text: string): boolean {
  if (!text.includes(',')) return false;
  const rows = parseCsvRows(text);
  if (rows.length < 2) return false;
  if (detectColumns(rows[0]!) !== null) return true;
  const cols = rows[0]!.length;
  if (cols < 2 || cols > 5) return false;
  const sameWidth = rows.every((r) => r.length === cols);
  if (!sameWidth) return false;
  const priced = rows.filter((r) => parseCediPrice(r[cols - 1]) !== null).length;
  return priced >= Math.ceil(rows.length * 0.6);
}

/** Deterministic CSV menu parser (zero AI cost). */
export function parseCsvMenu(csv: string, sourceRef: string): ParsedDraftItem[] {
  return rowsToItems(parseCsvRows(csv), sourceRef);
}

function colIndexFromRef(ref: string): number {
  const letters = ref.replace(/\d+$/, '').toUpperCase();
  let col = 0;
  for (let i = 0; i < letters.length; i += 1) {
    col = col * 26 + (letters.charCodeAt(i) - 64);
  }
  return Math.max(0, col - 1);
}

/** Deterministic Excel (.xlsx) parser reading sharedStrings.xml and sheet1.xml. */
export function parseXlsxMenu(bytes: Uint8Array, sourceRef: string): ParsedDraftItem[] {
  const entries = readZipEntries(
    bytes,
    new Set(['xl/sharedStrings.xml', 'xl/worksheets/sheet1.xml']),
  );
  const sheetXml = entries.get('xl/worksheets/sheet1.xml');
  if (!sheetXml) return [];

  const shared: string[] = [];
  const sstXml = entries.get('xl/sharedStrings.xml') ?? '';
  for (const si of sstXml.matchAll(/<si[\s>][\s\S]*?<\/si>/g)) {
    const parts = [...si[0].matchAll(/<t[^>]*>([\s\S]*?)<\/t>/g)].map((m) => decodeXml(m[1] ?? ''));
    shared.push(parts.join(''));
  }

  const rows: string[][] = [];
  for (const rowMatch of sheetXml.matchAll(/<row[\s>][\s\S]*?<\/row>/g)) {
    const row: string[] = [];
    for (const cell of rowMatch[0].matchAll(/<c\s+([^>]*)>([\s\S]*?)<\/c>/g)) {
      const attrs = cell[1] ?? '';
      const inner = cell[2] ?? '';
      const ref = attrs.match(/r="([A-Z]+\d+)"/i)?.[1];
      const type = attrs.match(/t="([^"]+)"/)?.[1];
      let val = '';
      if (type === 's') {
        const idx = Number(inner.match(/<v>(\d+)<\/v>/)?.[1] ?? -1);
        val = shared[idx] ?? '';
      } else if (type === 'inlineStr') {
        val = decodeXml(inner.match(/<t[^>]*>([\s\S]*?)<\/t>/)?.[1] ?? '');
      } else {
        val = decodeXml(inner.match(/<v>([\s\S]*?)<\/v>/)?.[1] ?? '');
      }
      const idx = ref ? colIndexFromRef(ref) : row.length;
      row[idx] = val.trim();
    }
    const normalized = Array.from({ length: row.length }, (_, i) => row[i] ?? '');
    if (normalized.some(Boolean)) rows.push(normalized);
  }
  return rowsToItems(rows, sourceRef);
}

/** Deterministic Word (.docx) parser extracting paragraphs from word/document.xml. */
export function parseDocxMenu(bytes: Uint8Array, sourceRef: string): ParsedDraftItem[] {
  const entries = readZipEntries(bytes, new Set(['word/document.xml']));
  const docXml = entries.get('word/document.xml');
  if (!docXml) return [];

  const paragraphs: string[] = [];
  for (const p of docXml.matchAll(/<w:p[\s>][\s\S]*?<\/w:p>/g)) {
    const runs = [...p[0].matchAll(/<w:t[^>]*>([\s\S]*?)<\/w:t>/g)].map((m) =>
      decodeXml(m[1] ?? ''),
    );
    const line = runs.join('').trim();
    if (line) paragraphs.push(line);
  }
  return parsePlainTextMenu(paragraphs.join('\n'), sourceRef);
}
