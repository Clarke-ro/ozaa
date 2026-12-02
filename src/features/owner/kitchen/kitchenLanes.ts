import type { Order } from '@/lib/api/types';

/** A finished ticket stays on the kitchen screen this long, so a cook can see what just went out. */
export const DONE_WINDOW_MS = 10 * 60_000;

type Ticket = Pick<Order, 'status' | 'createdAt' | 'updatedAt' | 'readyAt'>;

export type KitchenLanes<T> = { toCook: T[]; cooking: T[]; done: T[] };

/**
 * The kitchen screen's three lanes. The counter accepts orders first, so a new (`received`)
 * order is not the kitchen's yet. To cook and Cooking are oldest first (who has waited longest);
 * Done is newest first and only covers the last 10 minutes.
 */
export function kitchenLanes<T extends Ticket>(orders: readonly T[], now: number): KitchenLanes<T> {
  const oldest = (a: T, b: T) => a.createdAt.localeCompare(b.createdAt);
  // The mock never sets readyAt; there, the last change is when it turned ready.
  const doneAt = (o: T) => Date.parse(o.readyAt ?? o.updatedAt);
  return {
    toCook: orders.filter((o) => o.status === 'accepted').sort(oldest),
    cooking: orders.filter((o) => o.status === 'preparing').sort(oldest),
    done: orders
      .filter((o) => o.status === 'ready' && now - doneAt(o) <= DONE_WINDOW_MS)
      .sort((a, b) => doneAt(b) - doneAt(a)),
  };
}
