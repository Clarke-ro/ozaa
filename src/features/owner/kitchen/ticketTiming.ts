import type { Order } from '@/lib/api/types';

/**
 * How long a ticket should take, from the moment the guest ordered. One target for the venue, the
 * way most kitchen screens do it; 20 minutes matches the red line on the Orders board. It can
 * become an owner setting later (a contract change).
 */
export const KITCHEN_TARGET_MIN = 20;

export type TicketTiming =
  /** Still open, within the target. `share` (0 to 1) is how full the bar is. */
  | { kind: 'on_time'; minutes: number; target: number; share: number }
  /** Still open, past the target. */
  | { kind: 'late'; minutes: number; target: number; lateBy: number }
  /** Finished within the target (`earlyBy` can be 0). */
  | { kind: 'done_on_time'; minutes: number; earlyBy: number }
  /** Finished, but took longer than the target. */
  | { kind: 'done_late'; minutes: number; lateBy: number };

type Timed = Pick<Order, 'status' | 'createdAt' | 'updatedAt' | 'readyAt'>;

/**
 * The timer on a kitchen ticket. The clock runs from when the order was placed (the contract has no
 * "cooking started" time) and stops when it turned ready. Whole minutes only, never below 0.
 */
export function ticketTiming(
  order: Timed,
  now: number,
  target: number = KITCHEN_TARGET_MIN,
): TicketTiming {
  const done = order.status === 'ready' || order.status === 'served';
  // The mock never sets readyAt; there, the last change is when it turned ready.
  const end = done ? Date.parse(order.readyAt ?? order.updatedAt) : now;
  const minutes = Math.max(0, Math.floor((end - Date.parse(order.createdAt)) / 60_000));
  const over = minutes - target;
  if (done) {
    return over > 0
      ? { kind: 'done_late', minutes, lateBy: over }
      : { kind: 'done_on_time', minutes, earlyBy: -over };
  }
  return over > 0
    ? { kind: 'late', minutes, target, lateBy: over }
    : { kind: 'on_time', minutes, target, share: minutes / target };
}
