import type { MenuItem } from '../shared/types.ts';
import {
  cleanLine,
  isHeadingLine,
  isPlausibleMenuPrice,
  isStandalonePriceLine,
  isUiNoiseLine,
  matchPriceTail,
  MISSING_PRICE_TAIL,
  parseCediPrice,
} from './textFilters.ts';

export { parseCediPrice };

export type DietaryTag = MenuItem['dietary'][number];

export type ParsedDraftItem = {
  categoryName: string;
  name: string;
  description: string | null;
  pricePesewas: number | null;
  dietary?: DietaryTag[];
  allergens?: string[];
  photoMediaId?: string | null;
  photoUrl?: string | null;
  confidence: 'high' | 'medium' | 'low';
  flagReason: string | null;
  sourceRef: string | null;
};

export type ParsePlainTextOptions = {
  /** Strict mode (used for website HTML) never invents dishes from unpriced text lines. */
  strict?: boolean;
};

const DRINK_WORDS =
  /\b(drink|drinks|beverage|beverages|juice|juices|cocktail|cocktails|wine|beer|bar|tea|coffee|smoothie|mocktail|water|soda|sobolo)\b/i;

/** Infers whether a section heading is food or drinks so new categories get the right tab. */
export function inferCategoryKind(name: string): 'food' | 'drinks' {
  return DRINK_WORDS.test(name) ? 'drinks' : 'food';
}

/**
 * Parses menu text (WhatsApp lists, notes, DOCX paragraphs, website text) into draft dishes.
 * In default mode, lines with "- TBD" / "- Market Price" or clear dish text stay flagged for
 * review. In strict mode (websites), only priced dishes and explicit TBD lines are kept.
 */
export function parsePlainTextMenu(
  text: string,
  sourceRef: string | null = null,
  opts?: ParsePlainTextOptions,
): ParsedDraftItem[] {
  const strict = opts?.strict ?? false;
  const lines = text.replace(/\r\n?/g, '\n').split('\n').map(cleanLine).filter(Boolean);

  let section = 'Menu';
  const items: ParsedDraftItem[] = [];

  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i]!;
    if (isStandalonePriceLine(line) || isUiNoiseLine(line)) continue;

    // Many restaurant websites render dish name on one line and price on the next (or after a
    // 1-line description). Check that before classifying short dish names as section headings.
    const next = lines[i + 1];
    const afterNext = lines[i + 2];
    if (!line.endsWith(':') && !matchPriceTail(line, strict) && !MISSING_PRICE_TAIL.test(line)) {
      const nextPrice = next ? isPlausibleMenuPrice(next) : null;
      if (nextPrice !== null && line.length >= 2 && line.length <= 100) {
        let description: string | null = null;
        i += 1;
        const maybeDesc = lines[i + 1];
        if (
          maybeDesc &&
          !isUiNoiseLine(maybeDesc) &&
          !isStandalonePriceLine(maybeDesc) &&
          !isHeadingLine(maybeDesc) &&
          !matchPriceTail(maybeDesc, strict) &&
          !MISSING_PRICE_TAIL.test(maybeDesc) &&
          !(lines[i + 2] && isStandalonePriceLine(lines[i + 2]!)) &&
          maybeDesc.length <= 220
        ) {
          description = maybeDesc.slice(0, 400);
          i += 1;
        }
        items.push({
          categoryName: section,
          name: line.replace(/\.+$/, '').trim(),
          description,
          pricePesewas: nextPrice,
          confidence: 'high',
          flagReason: null,
          sourceRef,
        });
        continue;
      }

      const letters = line.replace(/[^A-Za-z]/g, '');
      const isAllCaps = letters.length >= 3 && letters === letters.toUpperCase();
      const singleWordAboveShortTitle =
        line.split(/\s+/).length === 1 && next !== undefined && next.split(/\s+/).length <= 3;
      const afterNextPrice = afterNext ? isPlausibleMenuPrice(afterNext) : null;
      if (
        !isAllCaps &&
        !singleWordAboveShortTitle &&
        next &&
        afterNextPrice !== null &&
        !isUiNoiseLine(next) &&
        !isStandalonePriceLine(next) &&
        !isHeadingLine(next) &&
        !matchPriceTail(next, strict) &&
        !MISSING_PRICE_TAIL.test(next) &&
        line.length >= 2 &&
        line.length <= 100 &&
        next.length <= 220
      ) {
        items.push({
          categoryName: section,
          name: line.replace(/\.+$/, '').trim(),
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
      if (name && !isUiNoiseLine(name)) {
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

    const match = matchPriceTail(line, strict);
    if (match) {
      const before = line
        .slice(0, match.index)
        .replace(/[-–—:|•\t.,]+$/, '')
        .trim();
      if (!before || isUiNoiseLine(before)) continue;

      // Split optional inline description separated by " - " or " | " if name is still clear.
      const parts = before.split(/\s+[—|]\s+|\s+-\s+/);
      const name = (parts[0] ?? before).replace(/\.+$/, '').trim().slice(0, 100);
      if (!name || isUiNoiseLine(name)) continue;
      let description = parts.length > 1 ? parts.slice(1).join(' — ').trim().slice(0, 400) : null;

      // If the very next line looks like a description (not a heading and has no price), attach it.
      if (
        !description &&
        next &&
        !isUiNoiseLine(next) &&
        !isStandalonePriceLine(next) &&
        !isHeadingLine(next) &&
        !matchPriceTail(next, strict) &&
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
        pricePesewas: match.pricePesewas,
        confidence: 'high',
        flagReason: null,
        sourceRef,
      });
    } else if (!strict && line.length >= 2 && line.length <= 100 && !/[.!?]$/.test(line)) {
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
