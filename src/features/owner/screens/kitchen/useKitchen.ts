import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { useOwnerSession } from '@/features/session';
import { useOwnerPollMs } from '../../data/liveState';
import { useNow } from '@/lib/useNow';
import { ownerKeys } from '../../data/keys';
import { kitchenLanes } from '../../kitchen/kitchenLanes';
import { useOrderMove } from '../orders/useOrderMove';
import { useVenuePay } from '../orders/useVenuePay';

// Ticket ages and the Done lane only need to move once every half minute.
const TICK_MS = 30_000;

/**
 * The kitchen display's data: the orders the kitchen still has (the contract's `live` list,
 * received to ready), split into lanes, plus the cooking moves. It sits under the orders key,
 * so any move anywhere refreshes it.
 */
export function useKitchen() {
  // Slower while the live stream is open; see useVenueLive.
  const pollMs = useOwnerPollMs();
  const venueId = useOwnerSession((state) => state.venueId) ?? '';
  const role = useOwnerSession((state) => state.role) ?? 'kitchen';
  const now = useNow(TICK_MS);
  const { venue } = useVenuePay(venueId);
  const orders = useQuery({
    queryKey: [...ownerKeys.orders(venueId), 'kitchen'],
    queryFn: () => api.ownerListOrders(venueId, { live: true }),
    enabled: Boolean(venueId),
    refetchInterval: pollMs,
  });
  const move = useOrderMove(venueId, role);
  const lanes = kitchenLanes(orders.data?.items ?? [], now);
  return { role, now, venue, orders, lanes, move };
}
