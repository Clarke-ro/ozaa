import { useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { api } from '@/lib/api';
import { useOwnerSession } from '@/features/session';
import type { Order } from '@/lib/api/types';
import { DEFAULT_CURRENCY } from '@/lib/money';
import { useOwnerPollMs } from '../../data/liveState';
import { ownerKeys } from '../../data/keys';
import { latestUpdatedAt, mergeOrderPages } from '../../desk/mergeOrders';
import { orderRange, type OrderRange } from '../../desk/orderRange';
import { MarkPaidSheet } from './MarkPaidSheet';
import { OrderCard } from './OrderCard';
import { useOrderMove } from './useOrderMove';
import { useRejectOrder } from './useRejectOrder';
import { useVenuePay } from './useVenuePay';
import { useNow } from '@/lib/useNow';

// Only a safety net while the venue loads; every venue has a zone in its opening hours.
const FALLBACK_ZONE = 'Africa/Accra';
// Ticket ages only need to move once every half minute.
const TICK_MS = 30_000;

/**
 * Everything a page of tickets needs, shared by Orders and the one-stage page (New, Cooking,
 * Ready): the orders for a date range, the clock for ticket ages, the next-step mutation, and
 * the "Mark paid" sheet and the reject confirm. `card` draws one ticket with all of that wired in.
 * These are the counter's pages, so a ticket only offers Accept, Reject and Served; the cooking
 * steps are on the kitchen display.
 */
export function useOrderDesk(range: OrderRange, compact: boolean) {
  // Slower while the live stream is open; see useVenueLive.
  const pollMs = useOwnerPollMs();
  const router = useRouter();
  const venueId = useOwnerSession((state) => state.venueId) ?? '';
  const role = useOwnerSession((state) => state.role) ?? 'waiter';
  const [paying, setPaying] = useState<Order | null>(null);
  const now = useNow(TICK_MS);
  const { venue, methods } = useVenuePay(venueId);
  // The range's days start at midnight where the venue is, not where this phone is.
  const period = orderRange(range, now, venue.data?.hours.timezone ?? FALLBACK_ZONE);
  // A range gets its own entry under the orders key, so a save refreshes this list too.
  // The chime keeps its own small poll and does not download this list.
  const key = range === 'all' ? ownerKeys.orders(venueId) : [...ownerKeys.orders(venueId), range];
  const held = useRef<{ key: string; items: Order[] } | null>(null);
  const orders = useQuery({
    queryKey: key,
    queryFn: async () => {
      const cacheKey = `${venueId}:${period.since ?? ''}:${period.until ?? ''}`;
      const previous = held.current?.key === cacheKey ? held.current.items : null;
      const page = await api.ownerListOrders(venueId, {
        ...period,
        updatedSince: previous ? latestUpdatedAt(previous) : undefined,
      });
      const items = mergeOrderPages(previous, page.items);
      held.current = { key: cacheKey, items };
      return { items, nextCursor: null };
    },
    enabled: Boolean(venueId),
    refetchInterval: pollMs,
  });
  const canCreate = role === 'owner' || role === 'manager' || role === 'waiter';
  const currency = venue.data?.currency ?? DEFAULT_CURRENCY;
  const move = useOrderMove(venueId, role, true);
  const reject = useRejectOrder(venueId);
  const canReject = role === 'owner' || role === 'manager';

  const card = (order: Order) => (
    <OrderCard
      key={order.id}
      order={order}
      now={now}
      currency={currency}
      next={move.label(order)}
      busy={move.busy(order)}
      onNext={() => move.run(order)}
      onOpen={() => router.push(`/owner/orders/${order.id}`)}
      onMarkPaid={canCreate ? () => setPaying(order) : undefined}
      onReject={canReject ? () => reject.ask(order) : undefined}
      compact={compact}
    />
  );
  const paySheet =
    paying && venue.data ? (
      <MarkPaidSheet
        order={paying}
        venueId={venueId}
        methods={methods}
        currency={venue.data.currency}
        onClose={() => setPaying(null)}
      />
    ) : null;

  const sheets = (
    <>
      {paySheet}
      {reject.dialog}
    </>
  );

  return { venueId, venue, orders, canCreate, card, sheets };
}
