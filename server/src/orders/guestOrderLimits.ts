import { Problem } from '../http/problem.ts';
import {
  LINK_ORDERS_PER_IP_PER_HOUR,
  PROMO_FAIL_WINDOW_MS,
  PROMO_FAILS_PER_IP,
  PROMO_FAILS_PER_VENUE,
  slidingWindow,
  TABLE_ORDERS_PER_IP_PER_HOUR,
  type GuestLimits,
} from '../http/rateLimit.ts';
import type { GuestClaims } from '../guest/token.ts';
import { UNPAID_HOLD_MS } from './orderInventory.ts';

// One table visit placing more than this many orders in 10 minutes is a script, not a guest:
// it would flood the kitchen. Retries of the same order count too, which is fine at this level.
const ORDERS_PER_VISIT = 20;
const ORDER_WINDOW_MS = 10 * 60_000;

/**
 * The caps on guest orders, in memory like the other limits (src/http/rateLimit.ts explains each
 * size): per visit, per address at one venue, and on promo codes that didn't work.
 */
export function guestOrderLimits(options: { now: () => number; limits?: GuestLimits }) {
  const { now, limits = {} } = options;
  const perVisit = slidingWindow({ limit: ORDERS_PER_VISIT, windowMs: ORDER_WINDOW_MS, now });
  // An unpaid order holds its dishes and promo uses for UNPAID_HOLD_MS, so count over that long.
  const tablePerIp = slidingWindow({
    limit: limits.tableOrdersPerIpPerHour ?? TABLE_ORDERS_PER_IP_PER_HOUR,
    windowMs: UNPAID_HOLD_MS,
    now,
  });
  const linkPerIp = slidingWindow({
    limit: limits.linkOrdersPerIpPerHour ?? LINK_ORDERS_PER_IP_PER_HOUR,
    windowMs: UNPAID_HOLD_MS,
    now,
  });
  const promoFailsByIp = slidingWindow({
    limit: limits.promoFailsPerIp ?? PROMO_FAILS_PER_IP,
    windowMs: PROMO_FAIL_WINDOW_MS,
    now,
  });
  const promoFailsByVenue = slidingWindow({
    limit: limits.promoFailsPerVenue ?? PROMO_FAILS_PER_VENUE,
    windowMs: PROMO_FAIL_WINDOW_MS,
    now,
  });

  return {
    /** Counts one order from this visit and address, or throws 429. */
    countOrder(guest: GuestClaims, ip: string): void {
      const perIp = guest.tableCode === null ? linkPerIp : tablePerIp;
      if (!perVisit.hit(guest.sid) || !perIp.hit(`${ip}:${guest.venueId}`))
        throw new Problem(
          429,
          'rate_limited',
          'Too many orders at once. Ask a waiter if something is wrong.',
        );
    },
    /** Throws 429 while this address or venue has had too many codes that didn't work. */
    checkPromoTries(ip: string, venueId: string): void {
      if (promoFailsByIp.full(ip) || promoFailsByVenue.full(venueId))
        throw new Problem(
          429,
          'promo_tries',
          'Too many codes that didn’t work. Wait 15 minutes, or order without a code.',
        );
    },
    /** Counts a code that fits no promo here, so codes can't be guessed one after another. */
    notePromoFail(ip: string, venueId: string): void {
      promoFailsByIp.hit(ip);
      promoFailsByVenue.hit(venueId);
    },
  };
}
