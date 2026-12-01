import type { ChannelKind, Order } from '../shared/types.ts';

/**
 * What the outbox sends to an outside channel (docs/connectors-plan.md section 3). Each job is
 * saved in `connector_jobs` in the same transaction as the change that caused it, then sent by
 * the outbox runner, so a crash or a Chowdeck outage can't lose an accept or a reject.
 */
export type ConnectorJob =
  /** Send the menu as it is now. The adapter picks a full or a partial send (5b.11). */
  | { kind: 'publish_menu' }
  | { kind: 'accept'; ref: string; prepMinutes: number }
  | { kind: 'reject'; ref: string; reason: string }
  | { kind: 'ready'; ref: string };

type MovedOrder = { channel: ChannelKind; externalRef: string | null; etaMinutes: number | null };

// Chowdeck needs a preparation time to accept. Staff set none yet, so we send a usual kitchen wait.
const DEFAULT_PREP_MINUTES = 15;
// Chowdeck refunds the customer on a reject and shows them the reason, so it is never empty.
const DEFAULT_REJECT_REASON = 'The restaurant could not take this order.';

/**
 * What a status move must tell the order's channel. Every order goes through here: table and
 * online orders live only in Cravins, so they tell no one. A Chowdeck order tells Chowdeck when
 * staff accept, reject or mark it ready (connectors-plan section 4). "Preparing" is ours alone,
 * and "served" is Chowdeck's to say (the rider picks it up), so neither sends anything.
 */
export function jobsForMove(
  order: MovedOrder,
  next: Order['status'],
  cancelReason?: string | null,
): ConnectorJob[] {
  if (order.channel !== 'chowdeck' || !order.externalRef) return [];
  const ref = order.externalRef;
  if (next === 'accepted')
    return [{ kind: 'accept', ref, prepMinutes: order.etaMinutes ?? DEFAULT_PREP_MINUTES }];
  if (next === 'ready') return [{ kind: 'ready', ref }];
  if (next === 'cancelled')
    return [{ kind: 'reject', ref, reason: cancelReason?.trim() || DEFAULT_REJECT_REASON }];
  return [];
}

/** After this many failed tries a job stops and is marked failed, for a person to look at. */
export const MAX_ATTEMPTS = 8;

/** How long to wait after the nth failed try: 30 s, doubling, at most an hour. */
export function retryDelayMs(attempts: number): number {
  return Math.min(30_000 * 2 ** Math.max(0, attempts - 1), 60 * 60_000);
}
