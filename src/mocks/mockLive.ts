import type { ApiClient, LiveHandlers } from '@/lib/api/client';
import type { VenueEventKind } from '@/lib/api/types';
import { nextRetryMs } from '@/lib/live/retry';
import type { MockContext } from './mockContext';
import { autoStatus } from './mockRules';

type Nudge = Exclude<VenueEventKind, 'ready'>;

/** The calls that change what staff screens show, and the lists each one changes. */
const NUDGES: Partial<Record<keyof ApiClient, Nudge[]>> = {
  createOrder: ['orders', 'activity'],
  ownerCreateOrder: ['orders', 'activity'],
  ownerSetOrderStatus: ['orders', 'activity'],
  ownerRecordManualPayment: ['orders', 'activity'],
  ownerRefundTransaction: ['orders', 'activity'],
  verifyPayment: ['orders', 'activity'],
  createReview: ['activity'],
  ownerCreateShiftNote: ['activity'],
};

// Mock orders move by themselves as time passes (mockRules.ts autoStatus). Looking once a second
// is enough to nudge each move; the real server nudges at the moment it saves.
const CHECK_MS = 1_000;

type Watcher = { venueId: string; handlers: LiveHandlers };

/**
 * The mock's live stream (api/MOCKS.md, Live updates): `ready` at once, then a nudge after each
 * call that changes orders or the bell, and when a mock order moves by itself.
 * One device, one world, so a nudge whose venue the mock can't tell goes to every watcher.
 */
export function createMockLive(ctx: MockContext) {
  const watchers = new Set<Watcher>();
  const seen = new Map<string, string>();
  let ticker: ReturnType<typeof setInterval> | null = null;

  function publish(venueId: string | null, kind: Nudge) {
    const at = new Date(ctx.now()).toISOString();
    for (const watcher of watchers) {
      if (venueId && watcher.venueId !== venueId) continue;
      watcher.handlers.onEvent({ kind, at });
    }
  }

  /** Notes each order's stage; nudges its venue when one moved since the last look. */
  function check(quiet = false) {
    const moved = new Set<string>();
    for (const live of ctx.world.orders) {
      const status = autoStatus(live, ctx.now(), ctx.fast);
      const before = seen.get(live.order.id);
      seen.set(live.order.id, status);
      if (!quiet && before !== undefined && before !== status) moved.add(live.order.venueId);
    }
    moved.forEach((venueId) => publish(venueId, 'orders'));
  }

  function startTicker() {
    if (ticker) return;
    check(true);
    ticker = setInterval(() => check(), CHECK_MS);
  }

  function stopTickerIfIdle() {
    if (watchers.size > 0 || !ticker) return;
    clearInterval(ticker);
    ticker = null;
  }

  function ownerWatchVenue(venueId: string, handlers: LiveHandlers): () => void {
    let stopped = false;
    let attempt = 0;
    let timer: ReturnType<typeof setTimeout> | null = null;
    const watcher: Watcher = { venueId, handlers };

    const connect = () => {
      if (stopped) return;
      // Offline in the demo: the stream drops and comes back like the real one.
      if (!ctx.isOnline()) {
        handlers.onState('down');
        timer = setTimeout(connect, nextRetryMs(attempt));
        attempt += 1;
        return;
      }
      attempt = 0;
      watchers.add(watcher);
      startTicker();
      handlers.onState('live');
      handlers.onEvent({ kind: 'ready', at: new Date(ctx.now()).toISOString() });
    };

    handlers.onState('connecting');
    timer = setTimeout(connect, 0);
    return () => {
      stopped = true;
      if (timer) clearTimeout(timer);
      watchers.delete(watcher);
      stopTickerIfIdle();
    };
  }

  /** Wraps the mock's calls so each one in NUDGES sends its nudges once it has worked. */
  function withNudges(api: ApiClient): ApiClient {
    const wrapped = { ...api } as Record<string, unknown>;
    for (const [name, kinds] of Object.entries(NUDGES) as [keyof ApiClient, Nudge[]][]) {
      const call = api[name] as (...args: unknown[]) => Promise<unknown>;
      wrapped[name] = async (...args: unknown[]) => {
        const result = await call(...args);
        if (ticker) check(true);
        kinds.forEach((kind) => publish(null, kind));
        return result;
      };
    }
    wrapped.ownerWatchVenue = ownerWatchVenue;
    return wrapped as ApiClient;
  }

  return { publish, withNudges };
}
