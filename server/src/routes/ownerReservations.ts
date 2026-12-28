import { randomUUID } from 'node:crypto';
import { Hono, type Context } from 'hono';
import { and, asc, eq, gte, inArray, lt } from 'drizzle-orm';
import { z } from 'zod';
import { recordActivity, staffActor } from '../activity/log.ts';
import { diningTables, idempotencyKeys, reservations } from '../db/schema.ts';
import { body, Problem } from '../http/problem.ts';
import { roleAt, signedIn, type OwnerDeps } from '../owner/staff.ts';
import {
  bookingTiming,
  canMove,
  depositFor,
  reservationSettingsOf,
  shiftDay,
  tableTaken,
  venueMoment,
  type ReservationMove,
} from '../shared/reservations.ts';
import type { StaffRole } from '../shared/types.ts';
import { reservationOf, type ReservationRow } from '../reservations/reservationStore.ts';
import { venueRowById, type VenueProfile } from '../venues/venueData.ts';
import { floorOf } from './deskStats.ts';

// Who may do what (api/openapi.yaml owner-reservations; plan, 9 Dec 2026).
const FRONT: StaffRole[] = ['owner', 'manager', 'waiter'];
const DESK: StaffRole[] = ['owner', 'manager'];
// Any table id: the sample tables' ids hold dashes (tbl_mamas-kitchen_1), which the contract's
// pattern doesn't allow. The route checks the table is this venue's, so a loose check is safe.
const TABLE_ID = /^tbl_[A-Za-z0-9_-]{1,60}$/;
const ACCRA = 'Africa/Accra';

const phone = z
  .string()
  .regex(/^\+[1-9][0-9]{6,14}$/)
  .nullable();
const fields = {
  startsAt: z.iso.datetime({ offset: true }),
  durationMinutes: z.number().int().min(30).max(360),
  partySize: z.number().int().min(1).max(30),
  tableId: z.string().regex(TABLE_ID).nullable(),
  name: z.string().trim().min(1).max(60),
  phone,
  note: z.string().trim().max(200).nullable(),
};
const createBody = z.object({
  ...fields,
  durationMinutes: fields.durationMinutes.optional(),
  tableId: fields.tableId.optional(),
  phone: phone.optional(),
  note: fields.note.optional(),
});
const patchBody = z
  .object(fields)
  .partial()
  .refine((v) => Object.keys(v).length > 0, 'Change at least one thing.');
const seatBody = z.object({ tableId: z.string().regex(TABLE_ID).optional() });
const depositBody = z.object({
  method: z.enum(['cash', 'card_machine', 'bank_transfer', 'momo_merchant']),
});

/**
 * Table bookings (BUILD.md 9b.6). Owners, managers and waiters take and run them; refunds are for
 * owners and managers. Guest details are kept with no timed deletion (Clarke, 9 Dec 2026), never
 * logged, and never in a URL: the app searches the day's list itself.
 */
export function ownerReservationRoutes(deps: OwnerDeps & { siteUrl: string }) {
  const app = new Hono();
  const { db } = deps;
  const base = '/owner/venues/:venueId/reservations';

  const at = async (c: Context, roles: StaffRole[] = FRONT) => {
    const venueId = c.req.param('venueId') ?? '';
    const who = await signedIn(c, deps);
    const role = roleAt(who, venueId, roles);
    const venue = await venueRowById(db, venueId);
    return { venue, who, role, timeZone: (venue.profile as VenueProfile).hours?.timezone ?? ACCRA };
  };
  const own = async (venueId: string, id: string) => {
    const [row] = await db
      .select()
      .from(reservations)
      .where(and(eq(reservations.id, id), eq(reservations.venueId, venueId)));
    if (!row) throw new Problem(404, 'not_found', 'That booking is gone.');
    return row;
  };
  const must = (row: ReservationRow, move: ReservationMove) => {
    if (!canMove(row.status, move)) throw new Problem(409, 'not_booked', 'This booking is closed.');
  };
  // The table must be this venue's, and free of other live bookings at that time.
  const checkTable = async (
    venueId: string,
    slot: { id?: string; tableId: string | null; startsAt: string; durationMinutes: number },
  ) => {
    if (!slot.tableId) return;
    const [table] = await db
      .select({ id: diningTables.id })
      .from(diningTables)
      .where(and(eq(diningTables.id, slot.tableId), eq(diningTables.venueId, venueId)));
    if (!table) throw new Problem(400, 'validation', 'That table isn’t at this venue.');
    const others = await db
      .select()
      .from(reservations)
      .where(
        and(
          eq(reservations.tableId, slot.tableId),
          inArray(reservations.status, ['booked', 'seated']),
        ),
      );
    const live = others.map((r) => ({ ...reservationOf(r), status: r.status }));
    if (tableTaken(slot, live, slot.id))
      throw new Problem(
        409,
        'table_taken',
        'That table is booked then. Pick another time or table.',
      );
  };
  const save = async (id: string, change: Partial<ReservationRow>) => {
    const [row] = await db
      .update(reservations)
      .set({ ...change, updatedAt: new Date(deps.now()) })
      .where(eq(reservations.id, id))
      .returning();
    return reservationOf(row!);
  };

  app.get(base, async (c) => {
    const { venue, timeZone } = await at(c);
    const date = c.req.query('date') ?? '';
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new Problem(400, 'validation', 'Pick a day.');
    // One day on the venue's own clock, earliest first.
    const rows = await db
      .select()
      .from(reservations)
      .where(
        and(
          eq(reservations.venueId, venue.id),
          gte(reservations.startsAt, new Date(venueMoment(date, '00:00', timeZone))),
          lt(reservations.startsAt, new Date(venueMoment(shiftDay(date, 1), '00:00', timeZone))),
        ),
      )
      .orderBy(asc(reservations.startsAt));
    return c.json({ items: rows.map(reservationOf) });
  });

  app.post(base, async (c) => {
    const { venue, who, role } = await at(c);
    const input = await body(c, createBody);
    // A double tap with the same Idempotency-Key gives back the first booking.
    const key = c.req.header('Idempotency-Key');
    const scope = `reservation:${venue.id}:${who.user.id}`;
    if (key) {
      const [seen] = await db
        .select()
        .from(idempotencyKeys)
        .where(and(eq(idempotencyKeys.scope, scope), eq(idempotencyKeys.key, key)));
      const firstId = (seen?.body as { id?: string } | null)?.id;
      if (firstId) return c.json(reservationOf(await own(venue.id, firstId)), 201);
    }
    const settings = reservationSettingsOf((venue.profile as VenueProfile).reservations);
    const durationMinutes = input.durationMinutes ?? settings.defaultMinutes;
    const tableId = input.tableId ?? null;
    await checkTable(venue.id, { tableId, startsAt: input.startsAt, durationMinutes });
    // The server works out the deposit from the venue's rule: the server amount wins.
    const deposit = depositFor(settings.deposit, input.partySize);
    const id = `rsv_${randomUUID().replaceAll('-', '')}`;
    const [row] = await db
      .insert(reservations)
      .values({
        id,
        venueId: venue.id,
        tableId,
        startsAt: new Date(input.startsAt),
        durationMinutes,
        partySize: input.partySize,
        name: input.name,
        phone: input.phone ?? null,
        note: input.note || null,
        depositPesewas: deposit > 0 ? deposit : null,
        depositStatus: deposit > 0 ? 'due' : null,
      })
      .returning();
    if (key) await db.insert(idempotencyKeys).values({ scope, key, status: 201, body: { id } });
    // Act 843: never log guest name or phone from reservations.
    await recordActivity(deps, {
      venueId: venue.id,
      category: 'table',
      action: 'reservation.created',
      title: `Booking added for party of ${input.partySize}`,
      detail: deposit > 0 ? 'Deposit required' : null,
      actor: staffActor(who, role),
      target: { type: 'reservation', id },
      amountPesewas: deposit > 0 ? deposit : null,
    });
    return c.json(reservationOf(row!), 201);
  });

  app.patch(`${base}/:reservationId`, async (c) => {
    const { venue, who, role } = await at(c);
    const row = await own(venue.id, c.req.param('reservationId'));
    must(row, 'edit');
    const patch = await body(c, patchBody);
    const next = { ...reservationOf(row), ...patch };
    await checkTable(venue.id, next);
    const saved = await save(row.id, {
      ...(patch.startsAt ? { startsAt: new Date(patch.startsAt) } : {}),
      ...(patch.durationMinutes ? { durationMinutes: patch.durationMinutes } : {}),
      ...(patch.partySize ? { partySize: patch.partySize } : {}),
      ...(patch.tableId !== undefined ? { tableId: patch.tableId } : {}),
      ...(patch.name ? { name: patch.name } : {}),
      ...(patch.phone !== undefined ? { phone: patch.phone } : {}),
      ...(patch.note !== undefined ? { note: patch.note || null } : {}),
    });
    await recordActivity(deps, {
      venueId: venue.id,
      category: 'table',
      action: 'reservation.updated',
      title: `Updated booking for party of ${saved.partySize}`,
      detail: null,
      actor: staffActor(who, role),
      target: { type: 'reservation', id: row.id },
    });
    return c.json(saved);
  });

  app.post(`${base}/:reservationId/cancel`, async (c) => {
    const { venue, who, role } = await at(c);
    const row = await own(venue.id, c.req.param('reservationId'));
    must(row, 'cancel');
    const saved = await save(row.id, { status: 'cancelled' });
    await recordActivity(deps, {
      venueId: venue.id,
      category: 'table',
      action: 'reservation.cancelled',
      title: `Cancelled booking for party of ${row.partySize}`,
      detail: null,
      actor: staffActor(who, role),
      target: { type: 'reservation', id: row.id },
    });
    return c.json(saved);
  });

  app.post(`${base}/:reservationId/no-show`, async (c) => {
    const { venue, who, role } = await at(c);
    const row = await own(venue.id, c.req.param('reservationId'));
    must(row, 'no_show');
    if (bookingTiming(row.startsAt.toISOString(), new Date(deps.now())) !== 'late')
      throw new Problem(409, 'too_early', 'Wait until 15 minutes after the time.');
    const saved = await save(row.id, { status: 'no_show' });
    await recordActivity(deps, {
      venueId: venue.id,
      category: 'table',
      action: 'reservation.no_show',
      title: `Marked booking no-show (party of ${row.partySize})`,
      detail: null,
      actor: staffActor(who, role),
      target: { type: 'reservation', id: row.id },
    });
    return c.json(saved);
  });

  app.post(`${base}/:reservationId/seat`, async (c) => {
    const { venue, who, role } = await at(c);
    const row = await own(venue.id, c.req.param('reservationId'));
    must(row, 'seat');
    const raw = await c.req.json().catch(() => ({}));
    const parsed = seatBody.safeParse(raw ?? {});
    if (!parsed.success) throw new Problem(400, 'validation', 'Check the details and try again.');
    const tableId = parsed.data.tableId ?? row.tableId;
    if (!tableId) throw new Problem(400, 'validation', 'Pick a table.');
    const floor = await floorOf(db, venue.id, venue.slug, deps.now(), deps.siteUrl);
    const table = floor.items.find((t) => t.id === tableId);
    if (!table) throw new Problem(404, 'not_found', 'That table is gone.');
    if (table.status !== 'free')
      throw new Problem(409, 'table_busy', 'Someone is at that table now. Pick another one.');
    const saved = await save(row.id, { tableId, status: 'seated', seatedAt: new Date(deps.now()) });
    await recordActivity(deps, {
      venueId: venue.id,
      category: 'table',
      action: 'reservation.seated',
      title: `Seated party of ${row.partySize} at Table ${table.code}`,
      detail: null,
      actor: staffActor(who, role),
      target: { type: 'reservation', id: row.id },
      tableCode: table.code,
    });
    return c.json(saved);
  });

  app.post(`${base}/:reservationId/deposit`, async (c) => {
    const { venue, who, role } = await at(c);
    const row = await own(venue.id, c.req.param('reservationId'));
    const { method } = await body(c, depositBody);
    // The same Idempotency-Key again (a retry) changes nothing and answers as the first time did.
    const key = c.req.header('Idempotency-Key');
    const scope = `deposit:${row.id}`;
    if (key) {
      const [seen] = await db
        .select()
        .from(idempotencyKeys)
        .where(and(eq(idempotencyKeys.scope, scope), eq(idempotencyKeys.key, key)));
      if (seen) return c.json(reservationOf(row));
    }
    if (row.depositStatus !== 'due')
      throw new Problem(409, 'deposit_not_due', 'No deposit is due.');
    const saved = await save(row.id, {
      depositStatus: 'paid',
      depositMethod: method,
      depositPaidAt: new Date(deps.now()),
    });
    if (key) await db.insert(idempotencyKeys).values({ scope, key, status: 200, body: {} });
    await recordActivity(deps, {
      venueId: venue.id,
      category: 'payment',
      action: 'reservation.deposit_paid',
      title: `Booking deposit paid · party of ${row.partySize}`,
      detail: method.replaceAll('_', ' '),
      actor: staffActor(who, role),
      target: { type: 'reservation', id: row.id },
      amountPesewas: row.depositPesewas ?? null,
    });
    return c.json(saved);
  });

  app.post(`${base}/:reservationId/deposit/refund`, async (c) => {
    const { venue, who, role } = await at(c, DESK);
    const row = await own(venue.id, c.req.param('reservationId'));
    if (row.depositStatus !== 'paid')
      throw new Problem(409, 'deposit_not_paid', 'The deposit isn’t paid.');
    const saved = await save(row.id, { depositStatus: 'refunded' });
    await recordActivity(deps, {
      venueId: venue.id,
      category: 'payment',
      action: 'reservation.deposit_refunded',
      title: `Booking deposit refunded · party of ${row.partySize}`,
      detail: null,
      actor: staffActor(who, role),
      target: { type: 'reservation', id: row.id },
      amountPesewas: row.depositPesewas ?? null,
    });
    return c.json(saved);
  });

  return app;
}
