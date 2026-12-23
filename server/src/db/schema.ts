import { sql } from 'drizzle-orm';
import { boolean, check, index, integer, pgTable, text, timestamp } from 'drizzle-orm/pg-core';
import { billQuotes, orders } from './tables/orders.ts';

// Every table the server keeps, one file per area. drizzle-kit reads this file to write migrations.
export * from './tables/venues.ts';
export * from './tables/staff.ts';
export * from './tables/menu.ts';
export * from './tables/orders.ts';
export * from './tables/guests.ts';
export * from './tables/owner.ts';
export * from './tables/media.ts';
export * from './tables/menuImports.ts';
export * from './tables/photoStudio.ts';
export * from './tables/connectors.ts';
export * from './tables/stock.ts';
export * from './tables/reservations.ts';

/**
 * Payments started in the app (api/openapi.yaml Payment). One row per Paystack charge.
 * Money is whole pesewas; only Paystack's "success" for the same amount sets status succeeded.
 */
export const payments = pgTable(
  'payments',
  {
    reference: text('reference').primaryKey(),
    // The app's Idempotency-Key. Unique, so a double tap, even one that reaches another copy of
    // the server, finds the first payment instead of charging twice.
    idempotencyKey: text('idempotency_key').notNull().unique(),
    // A payment always belongs to a real order. No cascade: payment records outlive any clean-up.
    orderId: text('order_id')
      .notNull()
      .references(() => orders.id),
    venueSlug: text('venue_slug').notNull(),
    method: text('method', { enum: ['momo', 'card'] }).notNull(),
    provider: text('provider', { enum: ['mtn', 'vod', 'atl'] }),
    amountPesewas: integer('amount_pesewas').notNull(),
    tipPesewas: integer('tip_pesewas').notNull().default(0),
    // The part of Paystack's fee the guest paid (FeePassing), inside amountPesewas. Never pays food.
    feePesewas: integer('fee_pesewas').notNull().default(0),
    // Money refunded back to the guest via Paystack (refund.processed webhook).
    refundedPesewas: integer('refunded_pesewas').notNull().default(0),
    // The bill quote it was started from. Null only for 2b sandbox payments made before quotes moved here.
    quoteId: text('quote_id').references(() => billQuotes.id),
    currency: text('currency', { enum: ['GHS'] })
      .notNull()
      .default('GHS'),
    status: text('status', {
      enum: ['pending', 'pay_offline', 'open_url', 'succeeded', 'failed', 'abandoned'],
    }).notNull(),
    displayText: text('display_text'),
    authorizationUrl: text('authorization_url'),
    approveBy: timestamp('approve_by', { withTimezone: true }),
    failureReason: text('failure_reason'),
    testMode: boolean('test_mode').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull(),
    paidAt: timestamp('paid_at', { withTimezone: true }),
    // When we last asked Paystack, so a guest polling every few seconds doesn't flood it.
    lastAskedAt: timestamp('last_asked_at', { withTimezone: true }),
  },
  (t) => [
    check('payments_amount_positive', sql`${t.amountPesewas} > 0`),
    check('payments_tip_not_negative', sql`${t.tipPesewas} >= 0`),
    check('payments_fee_not_negative', sql`${t.feePesewas} >= 0`),
    check(
      'payments_refunded_range',
      sql`${t.refundedPesewas} >= 0 and ${t.refundedPesewas} <= ${t.amountPesewas}`,
    ),
    index('payments_order').on(t.orderId),
  ],
  // Row Level Security on, with no rules: Supabase's public web API (and its anon key, which ships
  // in apps) can't read or write payments at all. The server connects as the table's owner, which
  // RLS doesn't restrict, so it is unaffected. Every new table gets .enableRLS() too.
).enableRLS();
