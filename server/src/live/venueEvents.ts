import type { StaffRole, VenueEvent, VenueEventKind } from '../shared/types.ts';

export type NudgeKind = Exclude<VenueEventKind, 'ready'>;
export type Nudge = (venueId: string, kinds: readonly NudgeKind[]) => void;

// Which event kinds each staff role may receive (api/openapi.yaml ownerWatchVenue).
// Kitchen staff only see orders; front-of-house and desk roles see orders, calls and notifications.
const ALLOWED_KINDS: Record<StaffRole, ReadonlySet<VenueEventKind>> = {
  owner: new Set(['ready', 'orders', 'waiterCalls', 'notifications']),
  manager: new Set(['ready', 'orders', 'waiterCalls', 'notifications']),
  waiter: new Set(['ready', 'orders', 'waiterCalls', 'notifications']),
  viewer: new Set(['ready', 'orders', 'waiterCalls', 'notifications']),
  kitchen: new Set(['ready', 'orders']),
  staff_scanner: new Set(),
};

/** True when this role is allowed to receive this live event kind. */
export function roleSeesEvent(role: StaffRole, kind: VenueEventKind): boolean {
  return ALLOWED_KINDS[role].has(kind);
}

/** Formats one VenueEvent as a Server-Sent Events frame (`data: {...}\n\n`). */
export function formatSseEvent(event: VenueEvent): string {
  return `data: ${JSON.stringify(event)}\n\n`;
}

export const SSE_PING = ': ping\n\n';

type Listener = {
  role: StaffRole;
  userId?: string;
  send: (event: VenueEvent) => void;
};

/**
 * In-memory live-update hub for one dyno (BUILD.md 9.7b). Listeners subscribe per venue and get
 * lightweight `{ kind, at }` nudges whenever orders, waiter calls or notifications change — never
 * order data or personal details. Moving to multiple dynos later swaps only this hub to Postgres
 * LISTEN/NOTIFY or Redis pub/sub.
 */
export function createVenueEventHub(now: () => number = Date.now) {
  const byVenue = new Map<string, Set<Listener>>();

  return {
    subscribe(
      venueId: string,
      role: StaffRole,
      send: (event: VenueEvent) => void,
      userId?: string,
    ): () => void {
      let set = byVenue.get(venueId);
      if (!set) {
        set = new Set();
        byVenue.set(venueId, set);
      }
      const listener: Listener = { role, userId, send };
      set.add(listener);
      return () => {
        set.delete(listener);
        if (set.size === 0) byVenue.delete(venueId);
      };
    },

    nudge(venueId: string, kinds: readonly NudgeKind[]): void {
      const listeners = byVenue.get(venueId);
      if (!listeners?.size || kinds.length === 0) return;
      const at = new Date(now()).toISOString();
      const unique = [...new Set(kinds)];
      for (const listener of listeners) {
        for (const kind of unique) {
          if (!roleSeesEvent(listener.role, kind)) continue;
          try {
            listener.send({ kind, at });
          } catch {
            // A broken stream closes on its own; never let one listener block others.
          }
        }
      }
    },

    listenerCount(venueId?: string): number {
      if (venueId !== undefined) return byVenue.get(venueId)?.size ?? 0;
      let total = 0;
      for (const set of byVenue.values()) total += set.size;
      return total;
    },

    userListenerCount(venueId: string, userId: string): number {
      const listeners = byVenue.get(venueId);
      if (!listeners) return 0;
      let count = 0;
      for (const listener of listeners) {
        if (listener.userId === userId) count += 1;
      }
      return count;
    },
  };
}

export type VenueEventHub = ReturnType<typeof createVenueEventHub>;
