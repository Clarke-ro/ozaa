import { randomUUID } from 'node:crypto';
import { and, eq, gt, isNotNull, isNull, sql } from 'drizzle-orm';
import type { Db } from '../db/client.ts';
import { chowdeckChannels, connectorJobs } from '../db/schema.ts';
import type { OutsideChannel } from './outbox.ts';

/** Minimal database/transaction handle needed to inspect enabled channels and queue sync jobs. */
export type SyncConn = Pick<Db, 'select' | 'insert' | 'update'>;

/**
 * Default batching window for routine menu edits (15 s). Rapid multi-field menu edits collapse
 * into one outbox publish job instead of flooding external APIs on every tap.
 */
export const MENU_SYNC_DEBOUNCE_MS = 15_000;

/**
 * External delivery channels that are connected AND switched on for this venue.
 * New delivery providers (Glovo, Bolt Food, Uber Eats) register their table check here.
 */
export async function enabledChannelsFor(db: SyncConn, venueId: string): Promise<OutsideChannel[]> {
  const [chowdeck] = await db
    .select({ venueId: chowdeckChannels.venueId })
    .from(chowdeckChannels)
    .where(
      and(
        eq(chowdeckChannels.venueId, venueId),
        eq(chowdeckChannels.enabled, true),
        isNotNull(chowdeckChannels.secretEncrypted),
      ),
    );
  return chowdeck ? ['chowdeck'] : [];
}

/**
 * Queues a coalesced `publish_menu` job for every enabled external channel of `venueId`.
 * - If an unfinished `publish_menu` job already exists for `(venueId, channel)`, it is reused
 *   instead of creating duplicates.
 * - If `debounceMs === 0` (for example when a dish just sold out), any delayed pending publish
 *   is pulled forward to `now` so delivery apps stop accepting out-of-stock dishes right away.
 */
export async function queueChannelMenuSync(
  db: SyncConn,
  venueId: string,
  now: number,
  options: { debounceMs?: number } = {},
): Promise<OutsideChannel[]> {
  const channels = await enabledChannelsFor(db, venueId);
  if (channels.length === 0) return [];
  const debounceMs = Math.max(0, options.debounceMs ?? MENU_SYNC_DEBOUNCE_MS);
  const dueAt = new Date(now + debounceMs);
  const queued: OutsideChannel[] = [];

  for (const channel of channels) {
    const [pending] = await db
      .select({ id: connectorJobs.id, nextTryAt: connectorJobs.nextTryAt })
      .from(connectorJobs)
      .where(
        and(
          eq(connectorJobs.venueId, venueId),
          eq(connectorJobs.channel, channel),
          isNull(connectorJobs.doneAt),
          isNull(connectorJobs.failedAt),
          sql`${connectorJobs.job}->>'kind' = 'publish_menu'`,
        ),
      )
      .limit(1);

    if (pending) {
      if (debounceMs === 0 && pending.nextTryAt.getTime() > now) {
        await db
          .update(connectorJobs)
          .set({ nextTryAt: dueAt })
          .where(and(eq(connectorJobs.id, pending.id), gt(connectorJobs.nextTryAt, dueAt)));
      }
      queued.push(channel);
      continue;
    }

    await db.insert(connectorJobs).values({
      id: `cjb_${randomUUID().replaceAll('-', '')}`,
      venueId,
      channel,
      job: { kind: 'publish_menu' },
      nextTryAt: dueAt,
      createdAt: new Date(now),
    });
    queued.push(channel);
  }

  return queued;
}
