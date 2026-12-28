import type { QueryKey } from '@tanstack/react-query';
import type { VenueEventKind } from '@/lib/api/types';
import { ownerKeys } from './keys';

/**
 * The cached lists a live nudge makes stale. `ready` comes on every (re)connect: refresh all once
 * to catch up on anything missed while the stream was down.
 */
export function liveKeys(kind: VenueEventKind, venueId: string): QueryKey[] {
  const orders = [
    ownerKeys.orders(venueId),
    ownerKeys.liveOrders(venueId),
    ownerKeys.floor(venueId),
    ownerKeys.dashboard(venueId),
  ];
  const activity = [ownerKeys.activity(venueId)];
  if (kind === 'orders') return orders;
  if (kind === 'activity') return activity;
  return [...orders, ...activity];
}
