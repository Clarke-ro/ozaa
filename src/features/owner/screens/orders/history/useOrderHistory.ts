import { useInfiniteQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { useOwnerSession } from '@/features/session';
import type { Order } from '@/lib/api/types';
import { useNow } from '@/lib/useNow';
import { ownerKeys } from '../../../data/keys';
import { HISTORY_STATUSES, type HistoryFilter } from '../../../desk/orderHistory';
import { orderRange, type OrderRange } from '../../../desk/orderRange';

// The period's start only moves at midnight, so a minute is plenty.
const MINUTE = 60_000;

/**
 * Finished orders (served, rejected) for a period, a page at a time, newest first. It sits under
 * the orders key, so serving or rejecting an order anywhere refreshes it. No polling: finished
 * orders don't change on their own.
 */
export function useOrderHistory(range: OrderRange, filter: HistoryFilter, timeZone: string) {
  const venueId = useOwnerSession((state) => state.venueId) ?? '';
  // Days start at midnight where the venue is, as on the rest of Orders.
  const now = useNow(MINUTE);
  const period = orderRange(range, now, timeZone);
  const query = useInfiniteQuery({
    queryKey: [...ownerKeys.orders(venueId), 'history', range, filter, period.since ?? ''],
    queryFn: ({ pageParam }) =>
      api.ownerListOrders(venueId, {
        ...period,
        status: HISTORY_STATUSES[filter],
        cursor: pageParam,
      }),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => last.nextCursor ?? undefined,
    enabled: Boolean(venueId),
  });
  // An order served while staff page back can show on two pages; keep it once.
  const seen = new Set<string>();
  const items: Order[] = [];
  for (const page of query.data?.pages ?? []) {
    for (const order of page.items) {
      if (seen.has(order.id)) continue;
      seen.add(order.id);
      items.push(order);
    }
  }
  return { query, items };
}
