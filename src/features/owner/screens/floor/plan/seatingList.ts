import type { FloorStatus } from '../../../floor/floorStatus';
import { needsYou, roomLook, type RoomLook } from './roomLook';

/** The tabs over the list beside the plan, as in Clarke's picture. */
export type SeatingTab = 'all' | 'reservation' | 'onDine';
export const SEATING_TABS: readonly SeatingTab[] = ['all', 'reservation', 'onDine'];

type Seat = {
  status: FloorStatus;
  nextBooking?: { startsAt: string; status: 'booked' | 'seated' } | null;
};

// Calm last: tables that need someone, then people eating, then tables about to be taken.
const LOOK_ORDER: Record<RoomLook, number> = { onDine: 1, reserved: 2, available: 3 };
const rank = (table: Seat, hold: number, now: Date) =>
  needsYou(table.status) === 'calling'
    ? 0
    : needsYou(table.status) === 'bill'
      ? 0.5
      : LOOK_ORDER[roomLook(table, hold, now)];

/** The list beside the plan, most urgent first. Tables keep their room order within a rank. */
export function seatingList<T extends Seat>(
  tables: readonly T[],
  tab: SeatingTab,
  holdMinutes: number,
  now: Date,
): T[] {
  return tables
    .filter((table) => tab === 'all' || (tab === 'onDine' && table.status !== 'free'))
    .map((table, index) => ({ table, index, rank: rank(table, holdMinutes, now) }))
    .sort((a, b) => a.rank - b.rank || a.index - b.index)
    .map((item) => item.table);
}

/** Counts for the table tabs. The Reservation tab counts bookings, from the day's list. */
export function seatingCounts(
  tables: readonly Seat[],
  holdMinutes: number,
  now: Date,
): Record<Exclude<SeatingTab, 'reservation'>, number> {
  return {
    all: tables.length,
    onDine: tables.filter((table) => roomLook(table, holdMinutes, now) === 'onDine').length,
  };
}
