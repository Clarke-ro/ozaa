import type { Channel } from '@/lib/api/types';

/**
 * Plain rules for the Chowdeck card on Integrations (docs/connectors-plan.md, BUILD.md 5b.4).
 */

/** The price rule typed on the card: a whole percent from 0 to 100. Blank is the menu price. */
export function priceRuleFrom(text: string, step: number): Channel['priceRule'] | null {
  const trimmed = text.trim();
  if (trimmed === '')
    return { percent: 0, roundToPesewas: step as Channel['priceRule']['roundToPesewas'] };
  if (!/^\d{1,3}$/.test(trimmed)) return null;
  const percent = Number(trimmed);
  if (percent > 100) return null;
  return { percent, roundToPesewas: step as Channel['priceRule']['roundToPesewas'] };
}

export type ChowdeckState =
  | { kind: 'not_connected' }
  | { kind: 'off' }
  | { kind: 'not_sent' }
  | { kind: 'sending' }
  /** Pending for over a minute: nothing is sending it yet (the connector is BUILD.md 5b.11). */
  | { kind: 'queued'; at: string | null }
  | { kind: 'failed'; at: string | null }
  | { kind: 'sent'; at: string | null }
  /** Sent, but the menu changed after: publish again. */
  | { kind: 'changed'; at: string | null };

/**
 * How long a publish may stay `pending` and still count as sending. The server only queues the
 * menu until the connector is built (BUILD.md 5b.11), so without a limit the page would spin and
 * ask every 2 s forever. A real send finishes well inside a minute.
 */
export const SEND_WAIT_MS = 60_000;

/** True while a pending send is young enough to keep showing Sending… and asking again. */
export function stillSending(sync: Channel['sync'] | undefined, now: number): boolean {
  if (sync?.state !== 'pending' || !sync.at) return false;
  return now - Date.parse(sync.at) < SEND_WAIT_MS;
}

/** The one state the card's status words come from. `menuUpdatedAt` is the menu as it is now. */
export function chowdeckState(
  channel: Channel,
  menuUpdatedAt: string,
  now: number = Date.now(),
): ChowdeckState {
  if (!channel.chowdeck) return { kind: 'not_connected' };
  if (!channel.enabled) return { kind: 'off' };
  const { sync } = channel;
  if (sync.state === 'off') return { kind: 'not_sent' };
  if (sync.state === 'pending')
    return stillSending(sync, now) ? { kind: 'sending' } : { kind: 'queued', at: sync.at };
  if (sync.state === 'failed') return { kind: 'failed', at: sync.at };
  const stale = !sync.menuUpdatedAt || Date.parse(sync.menuUpdatedAt) < Date.parse(menuUpdatedAt);
  return stale ? { kind: 'changed', at: sync.at } : { kind: 'sent', at: sync.at };
}
