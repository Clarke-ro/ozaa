import { boolean, index, integer, jsonb, pgTable, primaryKey, text } from 'drizzle-orm/pg-core';
import { at, money } from './columns.ts';
import { venues } from './venues.ts';

/**
 * Promos (Promo): rules the server applies to a bill. The best single promo wins; they never stack.
 * The rule fields (kind, percent, days, times…) are saved as one JSON value, as PromoInput.
 */
export const promos = pgTable(
  'promos',
  {
    id: text('id').primaryKey(),
    venueId: text('venue_id')
      .notNull()
      .references(() => venues.id, { onDelete: 'cascade' }),
    rule: jsonb('rule').notNull(),
    // A code guests type in, upper case. Null applies on its own.
    code: text('code'),
    enabled: boolean('enabled').notNull().default(true),
    usageCount: integer('usage_count').notNull().default(0),
    discountGivenPesewas: money('discount_given_pesewas').notNull().default(0),
    createdAt: at('created_at').notNull().defaultNow(),
    deletedAt: at('deleted_at'),
  },
  (t) => [index('promos_venue').on(t.venueId)],
).enableRLS();

/**
 * Persistent, append-only restaurant log book (ActivityLogEntry). Records operational events
 * across all 9 domains with strictly zero PII (Act 843). Private guest feedback sets `visibleAfter`
 * to its 2-hour delay so staff cannot trace who sent it while they are still seated.
 */
export const activityLog = pgTable(
  'activity_log',
  {
    id: text('id').primaryKey(),
    venueId: text('venue_id')
      .notNull()
      .references(() => venues.id, { onDelete: 'cascade' }),
    category: text('category', {
      enum: ['shift', 'order', 'payment', 'table', 'menu', 'stock', 'loyalty', 'guest', 'settings'],
    }).notNull(),
    action: text('action').notNull(),
    title: text('title').notNull(),
    detail: text('detail'),
    actorType: text('actor_type', { enum: ['staff', 'guest', 'system', 'channel'] }).notNull(),
    actorId: text('actor_id'),
    actorName: text('actor_name'),
    actorRole: text('actor_role', {
      enum: ['owner', 'manager', 'waiter', 'kitchen', 'viewer', 'staff_scanner'],
    }),
    targetType: text('target_type', {
      enum: [
        'order',
        'payment',
        'table',
        'reservation',
        'menu_item',
        'category',
        'ingredient',
        'staff',
        'loyalty',
        'review',
        'feedback',
        'promo',
        'link',
        'venue',
        'channel',
        'device',
      ],
    }),
    targetId: text('target_id'),
    amountPesewas: money('amount_pesewas'),
    tableCode: text('table_code'),
    orderNumber: integer('order_number'),
    visibleAfter: at('visible_after'),
    occurredAt: at('occurred_at').notNull().defaultNow(),
  },
  (t) => [
    index('activity_log_venue_time').on(t.venueId, t.occurredAt, t.id),
    index('activity_log_venue_cat_time').on(t.venueId, t.category, t.occurredAt),
  ],
).enableRLS();

/** The owner's own links on the guest home or menu (CustomLink). */
export const customLinks = pgTable(
  'custom_links',
  {
    id: text('id').primaryKey(),
    venueId: text('venue_id')
      .notNull()
      .references(() => venues.id, { onDelete: 'cascade' }),
    title: text('title').notNull(),
    url: text('url').notNull(),
    icon: text('icon'),
    placement: text('placement', { enum: ['button', 'banner', 'menu'] }).notNull(),
    startDate: at('start_date'),
    endDate: at('end_date'),
    sortOrder: integer('sort_order').notNull().default(0),
    clicks: integer('clicks').notNull().default(0),
    enabled: boolean('enabled').notNull().default(true),
  },
  (t) => [index('custom_links_venue').on(t.venueId)],
).enableRLS();

/**
 * Idempotency-Key store (5.3, used by every POST that creates something). The first answer is
 * saved; a retry with the same key and the same caller gets it back instead of doing it twice.
 * `scope` keeps one caller's key from ever returning another caller's answer.
 */
export const idempotencyKeys = pgTable(
  'idempotency_keys',
  {
    scope: text('scope').notNull(),
    key: text('key').notNull(),
    status: integer('status').notNull(),
    body: jsonb('body'),
    createdAt: at('created_at').notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.scope, t.key] }), index('idempotency_keys_age').on(t.createdAt)],
).enableRLS();
