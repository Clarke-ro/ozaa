import { randomUUID } from 'node:crypto';
import { and, asc, eq, inArray, isNull } from 'drizzle-orm';
import type { Db } from '../db/client.ts';
import { connectorJobs } from '../db/schema.ts';
import { MAX_ATTEMPTS, retryDelayMs, type ConnectorJob } from './jobs.ts';

export type OutsideChannel = 'chowdeck';

/**
 * One outside channel's adapter (Chowdeck's comes in BUILD.md 5b.11). `send` does one job and
 * throws if the channel didn't take it; the runner then tries again later. It reads the venue's
 * keys itself, so they never sit in a job row.
 */
export type Connector = {
  channel: OutsideChannel;
  send(venueId: string, job: ConnectorJob): Promise<void>;
};

/** Queues jobs. Pass the transaction of the change that needs them, so both save or neither. */
export async function enqueueJobs(
  db: Pick<Db, 'insert'>,
  input: { venueId: string; channel: OutsideChannel; jobs: ConnectorJob[]; now: number },
): Promise<void> {
  if (input.jobs.length === 0) return;
  const at = new Date(input.now);
  await db.insert(connectorJobs).values(
    input.jobs.map((job) => ({
      id: `cjb_${randomUUID().replaceAll('-', '')}`,
      venueId: input.venueId,
      channel: input.channel,
      job,
      nextTryAt: at,
      createdAt: at,
    })),
  );
}

function errorKind(error: unknown): string {
  if (!(error instanceof Error)) return 'unknown';
  const status = (error as { status?: unknown }).status;
  return typeof status === 'number' ? `${error.name} ${status}` : error.name;
}

/** How many unfinished jobs one round looks at. A round runs every 20 seconds. */
const ROUND = 50;

/**
 * Sends the jobs that are due, oldest first. Each venue's jobs on a channel go in order: while an
 * older one waits to retry, newer ones wait behind it, so Chowdeck never hears "ready" before
 * "accept". A failure is retried with growing waits, then marked failed after MAX_ATTEMPTS.
 */
export async function runDueJobs(input: {
  db: Db;
  connectors: Partial<Record<OutsideChannel, Connector>>;
  now: number;
}): Promise<{ sent: number; retrying: number; failed: number }> {
  const { db, connectors, now } = input;
  const result = { sent: 0, retrying: 0, failed: 0 };
  const channels = Object.keys(connectors) as OutsideChannel[];
  if (channels.length === 0) return result;
  const open = await db
    .select()
    .from(connectorJobs)
    .where(
      and(
        isNull(connectorJobs.doneAt),
        isNull(connectorJobs.failedAt),
        inArray(connectorJobs.channel, channels),
      ),
    )
    .orderBy(asc(connectorJobs.createdAt), asc(connectorJobs.id))
    .limit(ROUND);

  const held = new Set<string>();
  for (const row of open) {
    const line = `${row.venueId}:${row.channel}`;
    if (held.has(line)) continue;
    if (row.nextTryAt.getTime() > now) {
      held.add(line);
      continue;
    }
    const connector = connectors[row.channel];
    if (!connector) continue;
    try {
      await connector.send(row.venueId, row.job as ConnectorJob);
      await db
        .update(connectorJobs)
        .set({ doneAt: new Date(now), lastError: null })
        .where(eq(connectorJobs.id, row.id));
      result.sent += 1;
    } catch (error) {
      held.add(line);
      const attempts = row.attempts + 1;
      const gaveUp = attempts >= MAX_ATTEMPTS;
      await db
        .update(connectorJobs)
        .set({
          attempts,
          // The error's kind and HTTP status (why it was refused), never its message or body:
          // a channel's reply can carry a customer's details.
          lastError: errorKind(error),
          ...(gaveUp
            ? { failedAt: new Date(now) }
            : { nextTryAt: new Date(now + retryDelayMs(attempts)) }),
        })
        .where(eq(connectorJobs.id, row.id));
      if (gaveUp) result.failed += 1;
      else result.retrying += 1;
    }
  }
  return result;
}
