/**
 * Counts each caller's requests over a sliding window, in memory. One Basic dyno serves every
 * request, so memory is enough; a restart clears the counts. Old callers are swept out as the
 * window moves, so the map never keeps growing.
 */
export function slidingWindow(options: { limit: number; windowMs: number; now: () => number }) {
  const hits = new Map<string, number[]>();
  let lastSweep = 0;

  const sweep = (now: number) => {
    if (now - lastSweep < options.windowMs) return;
    lastSweep = now;
    for (const [key, times] of hits) {
      if (times.every((t) => t <= now - options.windowMs)) hits.delete(key);
    }
  };

  return {
    /** Counts one request; false when this caller is over the limit (the request is not counted). */
    hit(key: string): boolean {
      const now = options.now();
      sweep(now);
      const recent = (hits.get(key) ?? []).filter((t) => t > now - options.windowMs);
      if (recent.length >= options.limit) {
        hits.set(key, recent);
        return false;
      }
      recent.push(now);
      hits.set(key, recent);
      return true;
    },
    /** True when this caller is at the limit now. Counts nothing. */
    full(key: string): boolean {
      const now = options.now();
      return (
        (hits.get(key) ?? []).filter((t) => t > now - options.windowMs).length >= options.limit
      );
    },
    /** Gives back the newest hit. A send that was refused after being counted calls this. */
    drop(key: string): void {
      const recent = hits.get(key);
      if (!recent?.length) return;
      recent.pop();
      if (recent.length === 0) hits.delete(key);
    },
    size: () => hits.size,
  };
}

/**
 * How many guest writes one minute may hold.
 * A session is one phone's visit. The address cap is only a backstop: a dining room and a mobile
 * network put many real guests behind one public address, and they must not block each other.
 */
export const GUEST_NEW_VISITS_PER_MIN = 600;
/**
 * Visits started from the venue link (pickup or delivery, no table) per address per minute. A
 * table visit needs the key in the table's QR code; a link visit needs nothing, so a script could
 * start thousands. 20 a minute is still far more than one phone, or one mobile network's shared
 * address, opens for one venue.
 */
export const GUEST_LINK_VISITS_PER_MIN = 20;
export const GUEST_SESSION_WRITES_PER_MIN = 60;
export const GUEST_IP_WRITES_PER_MIN = 2_000;
export const PUBLIC_READS_PER_MIN = 600;
export const OWNER_CALLS_PER_MIN = 1_500;
export const WEBHOOKS_PER_MIN = 300;

/** Heroku's router adds the caller's address last; earlier entries can be faked by the caller. */
export function clientIp(forwardedFor: string | undefined): string {
  return forwardedFor?.split(',').at(-1)?.trim() || 'unknown';
}

/**
 * Orders one address may place at one venue in an hour, which is how long an unpaid order holds
 * its dishes and promo uses (UNPAID_HOLD_MS). Every new guest order is unpaid, so this caps how
 * much one address can hold at a time across all its visits.
 * - Table orders: a whole dining room shares the venue's Wi-Fi address. 200 is 50 tables placing
 *   four rounds each in one hour. A script needs a real table key to get here at all.
 * - Link orders (pickup or delivery): one person orders once or twice. 30 still leaves room for an
 *   office or a family behind one mobile network address.
 */
export const TABLE_ORDERS_PER_IP_PER_HOUR = 200;
export const LINK_ORDERS_PER_IP_PER_HOUR = 30;

/**
 * Promo codes that didn't work, per 15 minutes. A guest who mistypes a code tries a few times; a
 * script guessing codes tries thousands. Per address: 10. Per venue, across all addresses: 50,
 * so many phones together still can't try every short code. While a venue is at its limit, codes
 * there wait; orders without a code still go through.
 */
export const PROMO_FAILS_PER_IP = 10;
export const PROMO_FAILS_PER_VENUE = 50;
export const PROMO_FAIL_WINDOW_MS = 15 * 60_000;

/** Guest caps a test may lower, to prove them without hundreds of requests. */
export type GuestLimits = {
  newVisitsPerMinute?: number;
  linkVisitsPerMinute?: number;
  sessionWritesPerMinute?: number;
  ipWritesPerMinute?: number;
  publicReadsPerMinute?: number;
  ownerCallsPerMinute?: number;
  webhooksPerMinute?: number;
  tableOrdersPerIpPerHour?: number;
  linkOrdersPerIpPerHour?: number;
  promoFailsPerIp?: number;
  promoFailsPerVenue?: number;
};
