import type { Order } from '@/lib/api/types';
import { kitchenLanes } from './kitchenLanes';
import { ticketTiming } from './ticketTiming';

/** The chips above the kitchen grid. `all` is when no chip is picked. */
export type KitchenFilter = 'all' | 'toCook' | 'cooking' | 'late' | 'done';

type GridOrder = Pick<
  Order,
  'id' | 'number' | 'status' | 'createdAt' | 'updatedAt' | 'readyAt' | 'tableCode' | 'contact'
> & { lines: readonly { name: string }[] };

export type KitchenGrid<T> = { tickets: T[]; counts: Record<KitchenFilter, number> };

/**
 * The tickets on the kitchen grid, and the count on each chip. Open tickets come oldest first, so
 * late ones lead (every ticket has the same target); finished ones follow, newest first, for the
 * last 10 minutes (`kitchenLanes`). The counts ignore the search, so they always describe the
 * whole kitchen.
 */
export function kitchenGrid<T extends GridOrder>(
  orders: readonly T[],
  now: number,
  filter: KitchenFilter,
  query: string,
): KitchenGrid<T> {
  const lanes = kitchenLanes(orders, now);
  const open = [...lanes.toCook, ...lanes.cooking].sort((a, b) =>
    a.createdAt.localeCompare(b.createdAt),
  );
  const late = open.filter((o) => ticketTiming(o, now).kind === 'late');
  const picked: Record<KitchenFilter, T[]> = {
    all: [...open, ...lanes.done],
    toCook: lanes.toCook,
    cooking: lanes.cooking,
    late,
    done: lanes.done,
  };
  const counts = {
    all: picked.all.length,
    toCook: lanes.toCook.length,
    cooking: lanes.cooking.length,
    late: late.length,
    done: lanes.done.length,
  };
  return { tickets: picked[filter].filter((o) => matches(o, query)), counts };
}

/**
 * Order number (with or without #), table, customer name or a dish, in any case. Never the phone:
 * the kitchen does not show it (Act 843).
 */
function matches(order: GridOrder, query: string): boolean {
  const q = query.trim().replace(/^#/, '').toLowerCase();
  if (!q) return true;
  return [
    String(order.number),
    order.tableCode,
    order.contact?.name,
    ...order.lines.map((l) => l.name),
  ]
    .filter((text): text is string => Boolean(text))
    .some((text) => text.toLowerCase().includes(q));
}
