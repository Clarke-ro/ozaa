import type { OnlineOrdering } from '@/lib/api/types';

export type OrderMode = 'pickup' | 'delivery';

/**
 * Pickup or Delivery on the online page (BUILD.md 5b.7). The guest picks one at the top of the
 * page; checkout opens on the same choice. Only what the venue offers can be picked.
 */

/** What the venue offers, pickup first. Empty while online ordering is off. */
export function modeChoices(settings: OnlineOrdering): OrderMode[] {
  if (!settings.enabled) return [];
  return [
    ...(settings.pickup.enabled ? (['pickup'] as const) : []),
    ...(settings.delivery.enabled ? (['delivery'] as const) : []),
  ];
}

/** The guest's choice when both are on; otherwise the only one on offer (pickup if neither). */
export function orderMode(chosen: OrderMode, settings: OnlineOrdering): OrderMode {
  if (settings.pickup.enabled && settings.delivery.enabled) return chosen;
  return settings.delivery.enabled ? 'delivery' : 'pickup';
}
