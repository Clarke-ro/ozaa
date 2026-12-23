import { index, integer, jsonb, pgTable, text } from 'drizzle-orm/pg-core';
import { at } from './columns.ts';
import { venues } from './venues.ts';

/**
 * Photo Studio batch jobs (POST /owner/venues/{venueId}/photo-studio).
 * Tracks per-dish before/after results and counts monthly usage per action.
 */
export const photoStudioJobs = pgTable(
  'photo_studio_jobs',
  {
    id: text('id').primaryKey(),
    venueId: text('venue_id')
      .notNull()
      .references(() => venues.id, { onDelete: 'cascade' }),
    action: text('action', { enum: ['cutout', 'retouch', 'sample'] }).notNull(),
    status: text('status', { enum: ['queued', 'processing', 'done', 'failed'] }).notNull(),
    completedCount: integer('completed_count').notNull().default(0),
    totalCount: integer('total_count').notNull(),
    items: jsonb('items').notNull().default([]),
    error: text('error'),
    createdAt: at('created_at').notNull().defaultNow(),
    updatedAt: at('updated_at').notNull().defaultNow(),
  },
  (t) => [index('photo_studio_jobs_venue_created').on(t.venueId, t.createdAt)],
).enableRLS();
