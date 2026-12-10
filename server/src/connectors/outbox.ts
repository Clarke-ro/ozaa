import { randomUUID } from 'node:crypto';
import { and, asc, eq, inArray, isNull, lte, sql } from 'drizzle-orm';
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

// What the outbox may keep about a failure: the error's name, its HTTP status and the channel's
// short reason when the adapter supplies one (already cleaned of anything personal).
function errorKind(error: unknown): string {
  if (!(error instanceof Error)) return 'unknown';
  const { status, reason } = error as { status?: unknown; reason?: unknown };
  const kind = typeof status === 'number' ? `${error.name} ${status}` : error.name;
  return typeof reason === 'string' && reason ? `${kind}: ${reason}` : kind;
}

/** An adapter marks an error permanent when retrying can't change the answer (a 400, say). */
const isPermanent = (error: unknown) => (error as { permanent?: unknown })?.permanent === true;

/** How many due jobs one round looks at. A round runs every 20 seconds. */
const ROUND = 50;
/**
 * Temporary claim held while calling an outside channel (longer than the 15 s HTTP timeout).
 * If a worker crashes mid-call, the lease expires and another round retries the job.
 */
const LEASE_MS = 60_000;

/**
 * Sends the jobs that are due, oldest first. Each order's jobs go in order: while an older one
 * waits to retry, newer ones for that order wait behind it, so Chowdeck never hears "ready"
 * before "accept". Backed-off lines are filtered out in SQL so they never fill ROUND and starve
 * newly arrived orders. Each job is atomically leased before calling the outside channel so two
 * dynos running together never send the same job twice.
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
  const dueAt = new Date(now);
  const due = await db
    .select()
    .from(connectorJobs)
    .where(
      and(
        isNull(connectorJobs.doneAt),
        isNull(connectorJobs.failedAt),
        inArray(connectorJobs.channel, channels),
        lte(connectorJobs.nextTryAt, dueAt),
        // Exclude jobs sitting behind an earlier unfinished job on the same line that is backed off
        // or currently leased by another worker.
        sql`not exists (
          select 1 from connector_jobs earlier
          where earlier.done_at is null
            and earlier.failed_at is null
            and earlier.venue_id = ${connectorJobs.venueId}
            and earlier.channel = ${connectorJobs.channel}
            and coalesce(earlier.job->>'ref', 'menu') = coalesce(${connectorJobs.job}->>'ref', 'menu')
            and (earlier.created_at, earlier.id) < (${connectorJobs.createdAt}, ${connectorJobs.id})
            and earlier.next_try_at > ${dueAt}
        )`,
      ),
    )
    .orderBy(asc(connectorJobs.createdAt), asc(connectorJobs.id))
    .limit(ROUND);

  const held = new Set<string>();
  for (const row of due) {
    const job = row.job as ConnectorJob;
    const line = `${row.venueId}:${row.channel}:${'ref' in job ? job.ref : 'menu'}`;
    if (held.has(line)) continue;
    const connector = connectors[row.channel];
    if (!connector) continue;
    // Atomically lease this job so a second dyno running at the same moment skips it.
    const [claimed] = await db
      .update(connectorJobs)
      .set({ nextTryAt: new Date(now + LEASE_MS) })
      .where(
        and(
          eq(connectorJobs.id, row.id),
          isNull(connectorJobs.doneAt),
          isNull(connectorJobs.failedAt),
          lte(connectorJobs.nextTryAt, dueAt),
        ),
      )
      .returning({ id: connectorJobs.id });
    if (!claimed) {
      held.add(line);
      continue;
    }
    try {
      await connector.send(row.venueId, job);
      await db
        .update(connectorJobs)
        .set({ doneAt: new Date(now), lastError: null })
        .where(eq(connectorJobs.id, row.id));
      result.sent += 1;
    } catch (error) {
      const attempts = row.attempts + 1;
      // A permanent refusal fails now and frees the line; anything else waits and holds it.
      const gaveUp = isPermanent(error) || attempts >= MAX_ATTEMPTS;
      if (!gaveUp) held.add(line);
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
