import type { FloorStatus } from '../../../floor/floorStatus';
import { needsYou, roomLook, type RoomLook } from './roomLook';

/** The tabs over the list beside the plan. Reservation joins them with bookings (BUILD.md 9b.4). */
export type SeatingTab = 'all' | 'onDine';
export const SEATING_TABS: readonly SeatingTab[] = ['all', 'onDine'];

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
    .filter((table) => tab === 'all' || table.status !== 'free')
    .map((table, index) => ({ table, index, rank: rank(table, holdMinutes, now) }))
    .sort((a, b) => a.rank - b.rank || a.index - b.index)
    .map((item) => item.table);
}

export function seatingCounts(
  tables: readonly Seat[],
  holdMinutes: number,
  now: Date,
): Record<SeatingTab, number> {
  return {
    all: tables.length,
    onDine: tables.filter((table) => roomLook(table, holdMinutes, now) === 'onDine').length,
  };
}
