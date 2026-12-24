import type { MenuItem } from '../shared/types.ts';

export type DietaryTag = MenuItem['dietary'][number];

export type ParsedDraftItem = {
  categoryName: string;
  name: string;
  description: string | null;
  pricePesewas: number | null;
  dietary?: DietaryTag[];
  confidence: 'high' | 'medium' | 'low';
  flagReason: string | null;
  sourceRef: string | null;
};

const MAX_PESEWAS = 100_000_000;
const DRINK_WORDS =
  /\b(drink|drinks|beverage|beverages|juice|juices|cocktail|cocktails|wine|beer|bar|tea|coffee|smoothie|mocktail|water|soda|sobolo)\b/i;

/** Infers whether a section heading is food or drinks so new categories get the right tab. */
export function inferCategoryKind(name: string): 'food' | 'drinks' {
  return DRINK_WORDS.test(name) ? 'drinks' : 'food';
}

/**
 * Parses a Ghana cedi price string (e.g. "65", "GH₵65.50", "GHS 45", "1,200 cedis") into integer
 * pesewas. Returns null when blank or unreadable so the owner can fill it in during Review.
 */
export function parseCediPrice(raw: string | null | undefined): number | null {
  if (!raw) return null;
  const cleaned = raw
    .trim()
    .replace(/^(?:ghs|gh₵|gh¢|₵|¢|cedis?|ghc)\s*/i, '')
    .replace(/\s*(?:ghs|gh₵|gh¢|₵|¢|cedis?|ghc)$/i, '')
    .replaceAll(',', '')
    .trim();
  if (!/^\d+(?:\.\d{1,2})?$/.test(cleaned)) return null;
  const amount = Math.round(Number(cleaned) * 100);
  if (!Number.isFinite(amount) || amount < 0 || amount > MAX_PESEWAS) return null;
  return amount;
}

const PRICE_TAIL =
  /(?:[-–—:|•\t]+|\.{2,}|,\s+|\s{2,}|\s)\s*((?:ghs|gh₵|gh¢|₵|¢|ghc)?\s*\d[\d,]*(?:\.\d{1,2})?\s*(?:ghs|cedis?|ghc)?)\s*$/i;
const MISSING_PRICE_TAIL = /\s*[-–—:|]\s*(?:market\s*price|tbd|ask|n\/a|\?+)\s*$/i;
const HEADING_ONLY = /^[A-Za-z0-9 &/'’()-]{2,45}:?$/;
const LEADING_BULLET = /^(?:\d{1,3}[.)]\s+|[•▪▫◦●○◆◇★☆➤➢▸▹→\-*]+\s+)/;

function cleanLine(raw: string): string {
  return raw.trim().replace(LEADING_BULLET, '').trim();
}

function isStandalonePriceLine(line: string): boolean {
  return parseCediPrice(line) !== null;
}

function isHeadingLine(line: string): boolean {
  if (isStandalonePriceLine(line)) return false;
  if (PRICE_TAIL.test(line) || MISSING_PRICE_TAIL.test(line)) return false;
  if (!HEADING_ONLY.test(line)) return false;
  if (line.endsWith(':')) return true;
  // ALL CAPS or short 1-3 word title without punctuation looks like a section header.
  const letters = line.replace(/[^A-Za-z]/g, '');
  if (letters.length >= 3 && letters === letters.toUpperCase()) return true;
  return line.split(/\s+/).length <= 3 && !/[.,!?]/.test(line);
}

/**
 * Parses pasted menu text (WhatsApp lists, notes, DOCX paragraphs, website text) into draft
 * dishes. Dishes without a readable price are kept with `pricePesewas: null` and flagged.
 */
export function parsePlainTextMenu(
  text: string,
  sourceRef: string | null = null,
): ParsedDraftItem[] {
  const lines = text.replace(/\r\n?/g, '\n').split('\n').map(cleanLine).filter(Boolean);

  let section = 'Menu';
  const items: ParsedDraftItem[] = [];

  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i]!;
    if (isStandalonePriceLine(line)) continue;

    // Many restaurant websites render dish name on one line and price on the next (or after a
    // 1-line description). Check that before classifying short dish names as section headings.
    const next = lines[i + 1];
    const afterNext = lines[i + 2];
    if (!line.endsWith(':') && !PRICE_TAIL.test(line) && !MISSING_PRICE_TAIL.test(line)) {
      const nextPrice = next ? parseCediPrice(next) : null;
      if (nextPrice !== null && line.length >= 2 && line.length <= 100) {
        let description: string | null = null;
        i += 1;
        const maybeDesc = lines[i + 1];
        if (
          maybeDesc &&
          !isStandalonePriceLine(maybeDesc) &&
          !isHeadingLine(maybeDesc) &&
          !PRICE_TAIL.test(maybeDesc) &&
          !MISSING_PRICE_TAIL.test(maybeDesc) &&
          !(lines[i + 2] && isStandalonePriceLine(lines[i + 2]!)) &&
          maybeDesc.length <= 220
        ) {
          description = maybeDesc.slice(0, 400);
          i += 1;
        }
        items.push({
          categoryName: section,
          name: line,
          description,
          pricePesewas: nextPrice,
          confidence: 'high',
          flagReason: null,
          sourceRef,
        });
        continue;
      }

      const afterNextPrice = afterNext ? parseCediPrice(afterNext) : null;
      if (
        next &&
        afterNextPrice !== null &&
        !isStandalonePriceLine(next) &&
        !isHeadingLine(next) &&
        !PRICE_TAIL.test(next) &&
        !MISSING_PRICE_TAIL.test(next) &&
        line.length >= 2 &&
        line.length <= 100 &&
        next.length <= 220
      ) {
        items.push({
          categoryName: section,
          name: line,
          description: next.slice(0, 400),
          pricePesewas: afterNextPrice,
          confidence: 'high',
          flagReason: null,
          sourceRef,
        });
        i += 2;
        continue;
      }
    }

    if (isHeadingLine(line)) {
      section = line.replace(/:$/, '').trim().slice(0, 60) || section;
      continue;
    }

    if (MISSING_PRICE_TAIL.test(line)) {
      const name = line.replace(MISSING_PRICE_TAIL, '').trim().slice(0, 100);
      if (name) {
        items.push({
          categoryName: section,
          name,
          description: null,
          pricePesewas: null,
          confidence: 'low',
          flagReason: 'Price was missing',
          sourceRef,
        });
      }
      continue;
    }

    const match = line.match(PRICE_TAIL);
    if (match) {
      const priceText = match[1]!;
      const pricePesewas = parseCediPrice(priceText);
      const before = line
        .slice(0, match.index)
        .replace(/[-–—:|•\t.,]+$/, '')
        .trim();
      if (!before) continue;

      // Split optional inline description separated by " - " or " | " if name is still clear.
      const parts = before.split(/\s+[—|]\s+|\s+-\s+/);
      const name = (parts[0] ?? before).trim().slice(0, 100);
      let description = parts.length > 1 ? parts.slice(1).join(' — ').trim().slice(0, 400) : null;

      // If the very next line looks like a description (not a heading and has no price), attach it.
      if (
        !description &&
        next &&
        !isStandalonePriceLine(next) &&
        !isHeadingLine(next) &&
        !PRICE_TAIL.test(next) &&
        !MISSING_PRICE_TAIL.test(next) &&
        !(afterNext && isStandalonePriceLine(afterNext)) &&
        next.length <= 220
      ) {
        description = next.slice(0, 400);
        i += 1;
      }

      items.push({
        categoryName: section,
        name,
        description,
        pricePesewas,
        confidence: pricePesewas === null ? 'low' : 'high',
        flagReason: pricePesewas === null ? 'Could not read the price' : null,
        sourceRef,
      });
    } else if (line.length >= 2 && line.length <= 100 && !/[.!?]$/.test(line)) {
      items.push({
        categoryName: section,
        name: line,
        description: null,
        pricePesewas: null,
        confidence: 'low',
        flagReason: 'Price was missing',
        sourceRef,
      });
    }
  }
  return items;
}
