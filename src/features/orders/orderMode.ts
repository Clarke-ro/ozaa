import type { OnlineOrdering } from '@/lib/api/types';

export type OrderMode = 'pickup' | 'delivery';

/**
 * Pickup or Delivery at checkout for a menu-link order: only what the venue offers can be picked.
 */

/** The guest's choice when both are on; otherwise the only one on offer (pickup if neither). */
export function orderMode(chosen: OrderMode, settings: OnlineOrdering): OrderMode {
  if (settings.pickup.enabled && settings.delivery.enabled) return chosen;
  return settings.delivery.enabled ? 'delivery' : 'pickup';
}
