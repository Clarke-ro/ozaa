import { index, integer, jsonb, pgTable, text } from 'drizzle-orm/pg-core';
import { at } from './columns.ts';
import { venues } from './venues.ts';

/**
 * Menu import jobs (POST /owner/venues/{venueId}/menu-imports). Holds the parsed draft dishes,
 * shared add-on suggestions and clarifying questions until the owner confirms and applies them.
 */
export const menuImports = pgTable(
  'menu_imports',
  {
    id: text('id').primaryKey(),
    venueId: text('venue_id')
      .notNull()
      .references(() => venues.id, { onDelete: 'cascade' }),
    mode: text('mode', { enum: ['files', 'url', 'text'] }).notNull(),
    status: text('status', { enum: ['queued', 'reading', 'ready', 'applied', 'failed'] }).notNull(),
    progressPercent: integer('progress_percent').notNull().default(0),
    statusText: text('status_text').notNull().default(''),
    sourceUrl: text('source_url'),
    files: jsonb('files').notNull().default([]),
    questions: jsonb('questions').notNull().default([]),
    modifierGroups: jsonb('modifier_groups').notNull().default([]),
    items: jsonb('items').notNull().default([]),
    summary: jsonb('summary').notNull(),
    error: text('error'),
    createdAt: at('created_at').notNull().defaultNow(),
    updatedAt: at('updated_at').notNull().defaultNow(),
  },
  (t) => [index('menu_imports_venue_created').on(t.venueId, t.createdAt)],
).enableRLS();
