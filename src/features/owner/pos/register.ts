import type { MenuItem } from '@/lib/api/types';
import { pesewas, type Pesewas } from '@/lib/brand';
import { addOnTotal } from '@/lib/dishLogic';
import { unitPrice } from '@/lib/dishRules';
import type { DraftLine } from '../desk/manualOrder';

/**
 * The counter order on the register: one line per dish, in the order staff tapped them. Lines are
 * the same DraftLine Create order uses, so manualOrder() checks and sends them the same way.
 */

/** OrderLineInput.quantity allows at most 50 per dish line. */
export const MAX_LINE_QTY = 50;

/** Window width where Register shows Current Sale and Menu side by side cleanly alongside the sidebar. */
export const POS_SPLIT_FROM = 1000;

/** Maximum allowed quantity for a dish line (50 or remaining stockCount when set). */
export function lineCap(item: Pick<MenuItem, 'stockCount'>): number {
  if (item.stockCount == null) return MAX_LINE_QTY;
  return Math.max(0, Math.min(MAX_LINE_QTY, item.stockCount));
}

/** One more of this dish: a new line at the end, or one more on its line (capped at 50 / stockCount). */
export function addDish(lines: readonly DraftLine[], item: MenuItem): DraftLine[] {
  const cap = lineCap(item);
  if (cap <= 0) return [...lines];
  const found = lines.find((line) => line.key === item.id);
  if (!found) return [...lines, { key: item.id, item, quantity: 1, picks: {} }];
  if (found.quantity >= cap) return [...lines];
  return lines.map((line) =>
    line.key === item.id ? { ...line, quantity: Math.min(cap, line.quantity + 1) } : line,
  );
}

/** − and +; zero (or trash delete) takes the line off; upper-clamped to 50 / stockCount. */
export function setQuantity(
  lines: readonly DraftLine[],
  key: string,
  quantity: number,
): DraftLine[] {
  if (quantity <= 0) return lines.filter((line) => line.key !== key);
  return lines.map((line) =>
    line.key === key ? { ...line, quantity: Math.min(lineCap(line.item), quantity) } : line,
  );
}

/** A note for the kitchen on one dish line ("no pepper"). Blank takes it off. */
export function setLineNote(lines: readonly DraftLine[], key: string, note: string): DraftLine[] {
  const kept = note.trim() || undefined;
  return lines.map((line) => (line.key === key ? { ...line, note: kept } : line));
}

/** Total price of a single line in integer pesewas: (unit price + picked add-ons) × quantity. */
export function lineTotalPesewas(line: DraftLine): Pesewas {
  const each = unitPrice(line.item) + addOnTotal(line.item.modifierGroups, line.picks);
  return pesewas(each * line.quantity);
}

/** How many dishes each section chip covers, by section id, plus `all`. */
export function sectionCounts(items: readonly MenuItem[]): Record<string, number> {
  const counts: Record<string, number> = { all: items.length };
  for (const item of items) counts[item.categoryId] = (counts[item.categoryId] ?? 0) + 1;
  return counts;
}

/** Portions on the order, for "4 items" on the phone bar. */
export function lineCount(lines: readonly DraftLine[]): number {
  return lines.reduce((sum, line) => sum + line.quantity, 0);
}

/** Space between the register's dish cards on a wide screen. */
export const POS_GRID_GAP = 12;

/** Minimum dish card width inside the right-hand Menu card on wide screens. */
export const POS_CARD_MIN = 136;

/** Maximum columns in the right-hand Menu card on desktop, matching the 4-across layout. */
export const POS_MAX_COLUMNS = 4;

/** Phones show the dish cards two to a row. */
export const POS_PHONE_COLUMNS = 2;

/**
 * Dish columns inside the right-hand Menu card on a wide register: 1 to 4 columns based on
 * measured width so cards never shrink below POS_CARD_MIN and desktop (1440 px) renders 4 across.
 */
export function posGridColumns(gridWidth: number): number {
  if (!Number.isFinite(gridWidth) || gridWidth <= 0) return POS_MAX_COLUMNS;
  const fit = Math.floor((gridWidth + POS_GRID_GAP) / (POS_CARD_MIN + POS_GRID_GAP));
  return Math.max(1, Math.min(POS_MAX_COLUMNS, fit));
}
