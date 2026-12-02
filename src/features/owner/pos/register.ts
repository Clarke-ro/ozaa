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

/** Portions on the order, for "4 items" on the phone bar. */
export function lineCount(lines: readonly DraftLine[]): number {
  return lines.reduce((sum, line) => sum + line.quantity, 0);
}
