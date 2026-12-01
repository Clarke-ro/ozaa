import { sql } from 'drizzle-orm';
import { index, integer, jsonb, pgTable, text, unique } from 'drizzle-orm/pg-core';
import { at } from './columns.ts';
import { venues } from './venues.ts';

/**
 * The connector outbox (docs/connectors-plan.md section 3): work for an outside channel, such as
 * "accept Chowdeck order CD-123". A job is written in the same transaction as the change that
 * needs it, then sent by the runner with retries, so nothing is lost if the channel is down.
 * Payloads hold references and reasons only, never a customer's phone or the channel's keys.
 */
export const connectorJobs = pgTable(
  'connector_jobs',
  {
    id: text('id').primaryKey(),
    venueId: text('venue_id')
      .notNull()
      .references(() => venues.id, { onDelete: 'cascade' }),
    channel: text('channel', { enum: ['chowdeck'] }).notNull(),
    // ConnectorJob in server/src/connectors/jobs.ts.
    job: jsonb('job').notNull(),
    attempts: integer('attempts').notNull().default(0),
    nextTryAt: at('next_try_at').notNull(),
    // The last failure's kind (an error name or HTTP status), never a response body.
    lastError: text('last_error'),
    doneAt: at('done_at'),
    // Set after the last allowed try failed. The runner leaves it alone from then on.
    failedAt: at('failed_at'),
    createdAt: at('created_at').notNull().defaultNow(),
  },
  // The runner's question: which unfinished jobs are due? Finished ones stay out of the index.
  (t) => [
    index('connector_jobs_due')
      .on(t.nextTryAt)
      .where(sql`${t.doneAt} is null and ${t.failedAt} is null`),
  ],
).enableRLS();

/**
 * The connector inbox: one row per event an outside channel sent us. The key is unique per
 * channel (for Chowdeck, the order reference plus the event), and Chowdeck retries webhooks,
 * so a second delivery of the same event finds its row and does nothing.
 */
export const connectorEvents = pgTable(
  'connector_events',
  {
    id: text('id').primaryKey(),
    venueId: text('venue_id')
      .notNull()
      .references(() => venues.id, { onDelete: 'cascade' }),
    channel: text('channel', { enum: ['chowdeck'] }).notNull(),
    key: text('key').notNull(),
    receivedAt: at('received_at').notNull(),
  },
  (t) => [unique('connector_events_key').on(t.channel, t.key)],
).enableRLS();
