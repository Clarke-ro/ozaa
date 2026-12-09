import { sql } from 'drizzle-orm';
import { check, index, integer, pgTable, text } from 'drizzle-orm/pg-core';
import { at } from './columns.ts';
import { diningTables, venues } from './venues.ts';

/**
 * Table bookings taken by staff (BUILD.md 9b.6). Name, phone and note are personal data: never in
 * a URL or a log, never on the floor, never used for loyalty or marketing. They are kept, with no
 * timed deletion, until Clarke sets how long to keep them (9 Dec 2026). The deposit is recorded
 * here by staff; the money goes to the venue like any manual payment, never through Cravins.
 */
export const reservations = pgTable(
  'reservations',
  {
    id: text('id').primaryKey(),
    venueId: text('venue_id')
      .notNull()
      .references(() => venues.id, { onDelete: 'cascade' }),
    // A deleted table leaves the booking without one, rather than losing the booking.
    tableId: text('table_id').references(() => diningTables.id, { onDelete: 'set null' }),
    startsAt: at('starts_at').notNull(),
    durationMinutes: integer('duration_minutes').notNull(),
    partySize: integer('party_size').notNull(),
    name: text('name'),
    phone: text('phone'),
    note: text('note'),
    status: text('status', { enum: ['booked', 'seated', 'cancelled', 'no_show'] })
      .notNull()
      .default('booked'),
    seatedAt: at('seated_at'),
    depositPesewas: integer('deposit_pesewas'),
    depositStatus: text('deposit_status', { enum: ['due', 'paid', 'refunded'] }),
    depositMethod: text('deposit_method', {
      enum: ['cash', 'card_machine', 'bank_transfer', 'momo_merchant'],
    }),
    depositPaidAt: at('deposit_paid_at'),
    createdAt: at('created_at').notNull().defaultNow(),
    updatedAt: at('updated_at').notNull().defaultNow(),
  },
  (t) => [
    index('reservations_venue_time').on(t.venueId, t.startsAt),
    check(
      'reservations_limits',
      sql`${t.durationMinutes} between 30 and 360 and ${t.partySize} between 1 and 30`,
    ),
    // A deposit has an amount and a state, or neither.
    check(
      'reservations_deposit',
      sql`(${t.depositPesewas} is null) = (${t.depositStatus} is null) and (${t.depositPesewas} is null or ${t.depositPesewas} > 0)`,
    ),
  ],
).enableRLS();
