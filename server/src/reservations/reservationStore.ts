import { and, eq, gt, inArray, lt } from 'drizzle-orm';
import type { Db } from '../db/client.ts';
import { reservations } from '../db/schema.ts';
import type { Reservation } from '../shared/types.ts';

export type ReservationRow = typeof reservations.$inferSelect;

const MINUTE = 60_000;
// The floor looks this far ahead for a table's next booking: the rest of a service day.
const LOOK_AHEAD_MS = 24 * 60 * MINUTE;

/** A row as the contract shows it. */
export function reservationOf(row: ReservationRow): Reservation {
  return {
    id: row.id,
    tableId: row.tableId,
    startsAt: row.startsAt.toISOString(),
    durationMinutes: row.durationMinutes,
    partySize: row.partySize,
    name: row.name,
    phone: row.phone as Reservation['phone'],
    note: row.note,
    status: row.status,
    seatedAt: row.seatedAt?.toISOString() ?? null,
    deposit:
      row.depositPesewas && row.depositStatus
        ? {
            amountPesewas: row.depositPesewas as never,
            status: row.depositStatus,
            method: row.depositMethod,
            paidAt: row.depositPaidAt?.toISOString() ?? null,
          }
        : null,
    createdAt: row.createdAt.toISOString(),
  };
}

/** Seated guests keep their table "seated" on the floor for the booking's length after sitting down. */
function stillSeated(row: ReservationRow, now: number): boolean {
  const from = row.seatedAt?.getTime() ?? row.startsAt.getTime();
  return row.status === 'seated' && now < from + row.durationMinutes * MINUTE;
}

/**
 * What the floor needs from bookings: for each table, the booking seated there now or the next
 * one still to come (time, size and status only: no name or phone, Act 843), and which tables
 * have seated guests.
 */
export async function floorBookings(db: Db, venueId: string, now: number) {
  const rows = await db
    .select()
    .from(reservations)
    .where(
      and(
        eq(reservations.venueId, venueId),
        inArray(reservations.status, ['booked', 'seated']),
        gt(reservations.startsAt, new Date(now - LOOK_AHEAD_MS)),
        lt(reservations.startsAt, new Date(now + LOOK_AHEAD_MS)),
      ),
    );
  const next = new Map<string, ReservationRow>();
  const seatedTables = new Set<string>();
  const ordered = [...rows].sort((a, b) => a.startsAt.getTime() - b.startsAt.getTime());
  for (const row of ordered) {
    if (!row.tableId) continue;
    if (stillSeated(row, now)) {
      seatedTables.add(row.tableId);
      next.set(row.tableId, row);
      continue;
    }
    const open =
      row.status === 'booked' && row.startsAt.getTime() + row.durationMinutes * MINUTE > now;
    if (open && !seatedTables.has(row.tableId) && !next.has(row.tableId))
      next.set(row.tableId, row);
  }
  const bookingFor = (tableId: string) => {
    const row = next.get(tableId);
    if (!row) return null;
    return {
      reservationId: row.id,
      startsAt: row.startsAt.toISOString(),
      partySize: row.partySize,
      status: row.status as 'booked' | 'seated',
    };
  };
  return { bookingFor, seatedTables };
}
