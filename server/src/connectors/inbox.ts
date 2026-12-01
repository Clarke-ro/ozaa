import { randomUUID } from 'node:crypto';
import type { Db } from '../db/client.ts';
import { connectorEvents } from '../db/schema.ts';

/**
 * Notes an event from an outside channel. True the first time this key is seen, false after:
 * Chowdeck retries webhooks, so the handler acts only when this says true. `key` names the event
 * itself (for Chowdeck, the order reference plus the event), never a customer.
 */
export async function recordEvent(
  db: Db,
  event: { venueId: string; channel: 'chowdeck'; key: string; now: number },
): Promise<boolean> {
  const inserted = await db
    .insert(connectorEvents)
    .values({
      id: `cev_${randomUUID().replaceAll('-', '')}`,
      venueId: event.venueId,
      channel: event.channel,
      key: event.key,
      receivedAt: new Date(event.now),
    })
    .onConflictDoNothing()
    .returning({ id: connectorEvents.id });
  return inserted.length > 0;
}
