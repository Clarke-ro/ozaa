import type { QueryKey } from '@tanstack/react-query';
import type { VenueEventKind } from '@/lib/api/types';
import { ownerKeys } from './keys';

/**
 * The cached lists a live nudge makes stale. The floor and the sidebar counts show both orders
 * and calls, so either nudge refreshes them. `ready` comes on every (re)connect: refresh all once
 * to catch up on anything missed while the stream was down.
 */
export function liveKeys(kind: VenueEventKind, venueId: string): QueryKey[] {
  const orders = [
    ownerKeys.orders(venueId),
    ownerKeys.liveOrders(venueId),
    ownerKeys.floor(venueId),
    ownerKeys.dashboard(venueId),
  ];
  const calls = [ownerKeys.calls(venueId), ownerKeys.floor(venueId), ownerKeys.dashboard(venueId)];
  const bell = [ownerKeys.notifications(venueId)];
  if (kind === 'orders') return orders;
  if (kind === 'waiterCalls') return calls;
  if (kind === 'notifications') return bell;
  return [...orders, ownerKeys.calls(venueId), ...bell];
}
