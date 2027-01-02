import { IN_APP_CARD_ENABLED } from '@/lib/features';
import type { SplitMode } from './SplitChoice';

/** How the guest pays, picked on the order page (design canvas, Clarke 2026-11-23). */
export type PayPick = 'momo' | 'cash' | 'card';

export const TIPS = [0, 5, 10, 15] as const;
export type TipPercent = (typeof TIPS)[number];
/** Everything chosen in the payment part of the order page. */
export type PayInput = {
  pick: PayPick;
  mode: SplitMode;
  parts: number;
  tip: TipPercent;
  /** My items: the basket lines (cart keys) this guest pays for. */
  mine: string[];
};

/** What Place order does after the order is made. */
export type PlaceOrderPlan = 'checkout' | 'send';

/**
 * The boxes to show. Cash is for table orders only (never online pickup or delivery), and only
 * when the venue takes cash. Paystack handles all Mobile Money networks; card payments happen on
 * an external physical card terminal unless IN_APP_CARD_ENABLED is turned on.
 */
export function payMethodsFor(
  where: {
    table: boolean;
    delivery: boolean;
    cash: boolean;
  },
  flags: { inAppCard: boolean } = { inAppCard: IN_APP_CARD_ENABLED },
): PayPick[] {
  const list: PayPick[] = ['momo'];
  if (where.cash && where.table) list.push('cash');
  if (flags.inAppCard) list.push('card');
  return list;
}

/**
 * MoMo (and card if enabled) open the payment page (Paystack).
 * Cash at a table sends the order directly without starting an online charge.
 */
export function placeOrderPlan(pick: PayPick): PlaceOrderPlan {
  return pick === 'cash' ? 'send' : 'checkout';
}
