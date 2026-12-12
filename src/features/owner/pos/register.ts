import type { MenuItem } from '@/lib/api/types';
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

/** Tight gutter between compact Register dish cards. */
export const POS_GRID_GAP = 10;

/** Phones show the dish plates three to a row, like the inspiration Clarke sent on 11 Dec 2026. */
export const POS_PHONE_COLUMNS = 3;

const MIN_TILE_SLOT = 168;

/**
 * Desktop dish columns, set by Clarke on 12 Dec 2026: 7 when the sidebar is folded and the
 * checkout is hidden, 6 when one of the two shows, and 5 when both show.
 */
export function posDesktopColumns(sidebarCollapsed: boolean, hasTicket: boolean): number {
  if (sidebarCollapsed) return hasTicket ? 6 : 7;
  return hasTicket ? 5 : 6;
}

/**
 * Column count for the wide Register dish grid. Desktop uses the fixed counts above; tablets
 * work it out from the measured grid width so plates stay readable.
 */
export function posGridColumns(
  gridWidth: number,
  desktop: boolean,
  hasTicket: boolean,
  sidebarCollapsed = false,
): number {
  if (desktop) return posDesktopColumns(sidebarCollapsed, hasTicket);
  if (gridWidth <= 0) return hasTicket ? 3 : 4;
  return Math.min(5, Math.max(2, Math.floor((gridWidth + POS_GRID_GAP) / MIN_TILE_SLOT)));
}
