import type { OrderMove } from '@/features/orders';
import type { FloorTable, Order } from '@/lib/api/types';

export type DetailTable = Pick<FloorTable, 'status' | 'orderId'>;

/** The order's next kitchen step for this person, from nextOrderMove(), or null. */
export type NextStep = { move: OrderMove; status: Order['status'] };

export type ActionTone = 'primary' | 'secondary' | 'ghost';

export type DetailAction =
  | { id: 'markPaid'; tone: ActionTone }
  | { id: 'move'; tone: ActionTone; move: NextStep['move']; next: Order['status'] };

/**
 * The buttons in a table's sheet, most urgent first. Only the first urgent one is filled
 * (primary), so the sheet never has two filled buttons.
 */
export function detailActions(
  table: DetailTable,
  opts: { hasBill: boolean; step: NextStep | null },
): DetailAction[] {
  const list: DetailAction[] = [];
  if (opts.hasBill && table.orderId && table.status === 'waiting_to_pay') {
    list.push({ id: 'markPaid', tone: 'primary' });
  }
  if (opts.step && opts.hasBill && table.orderId) {
    list.push({ id: 'move', tone: 'secondary', move: opts.step.move, next: opts.step.status });
  }
  return list;
}
