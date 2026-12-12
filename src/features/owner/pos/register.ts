import type { MenuItem } from '@/lib/api/types';
import { foodCardColumns } from '@/ui/foodCardColumns';
import type { DraftLine } from '../desk/manualOrder';

/**
 * The counter order on the register: one line per dish, in the order staff tapped them. Lines are
 * the same DraftLine Create order uses, so manualOrder() checks and sends them the same way.
 */

/** One more of this dish: a new line at the end, or one more on its line. */
export function addDish(lines: readonly DraftLine[], item: MenuItem): DraftLine[] {
  const found = lines.find((line) => line.key === item.id);
  if (!found) return [...lines, { key: item.id, item, quantity: 1, picks: {} }];
  return lines.map((line) =>
    line.key === item.id ? { ...line, quantity: line.quantity + 1 } : line,
  );
}

/** − and +; zero takes the line off. */
export function setQuantity(
  lines: readonly DraftLine[],
  key: string,
  quantity: number,
): DraftLine[] {
  if (quantity <= 0) return lines.filter((line) => line.key !== key);
  return lines.map((line) => (line.key === key ? { ...line, quantity } : line));
}

/** A note for the kitchen on one dish line ("no pepper"). Blank takes it off. */
export function setLineNote(lines: readonly DraftLine[], key: string, note: string): DraftLine[] {
  const kept = note.trim() || undefined;
  return lines.map((line) => (line.key === key ? { ...line, note: kept } : line));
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
export const POS_GRID_GAP = 16;

/** Phones show the dish cards two to a row (Clarke's inspiration, 12 Dec 2026). */
export const POS_PHONE_COLUMNS = 2;

/**
 * Dish columns on a wide register: as many cards as fit across the measured grid. Before the
 * grid is measured, a first guess that leaves room for the checkout when it shows.
 */
export function posGridColumns(gridWidth: number, hasTicket: boolean): number {
  if (gridWidth <= 0) return hasTicket ? 3 : 4;
  return foodCardColumns(gridWidth, POS_GRID_GAP);
}
