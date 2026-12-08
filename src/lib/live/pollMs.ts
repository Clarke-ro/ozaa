import { POLL_MS } from '../polling';

/** Where the owner's live stream is: opening, open, or closed and waiting to try again. */
export type LiveState = 'connecting' | 'live' | 'down';

/** While the stream is open it nudges each change, so polling is only a safety net. */
const LIVE_SAFETY_MS = 30_000;

/**
 * How often an owner screen polls. Live: every 30 s, in case a nudge was lost. Otherwise the
 * screen's usual pace (5 s for tickets, slower for the bell), as before the stream existed.
 */
export function ownerPollMs(state: LiveState, downMs: number = POLL_MS.owner): number {
  return state === 'live' ? LIVE_SAFETY_MS : downMs;
}
