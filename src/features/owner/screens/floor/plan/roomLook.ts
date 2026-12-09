import type { FloorStatus } from '../../../floor/floorStatus';

/** The three colours on the plan and in its legend (Clarke's picture). */
export type RoomLook = 'available' | 'reserved' | 'onDine';
/** What a table needs from staff right now, shown as a badge: never a colour of its own. */
export type NeedsYou = 'calling' | 'bill';

type Booking = { startsAt: string; status: 'booked' | 'seated' } | null | undefined;

/**
 * How a table looks on the plan. Anyone at the table is "on dine". A free table is "reserved" from
 * `holdMinutes` before its next booking (the venue's setting, 60 by default), and stays so while
 * the guests are late, until staff seat them or mark a no-show.
 */
export function roomLook(
  table: { status: FloorStatus; nextBooking?: Booking },
  holdMinutes: number,
  now: Date,
): RoomLook {
  if (table.status !== 'free') return 'onDine';
  const booking = table.nextBooking;
  if (booking?.status !== 'booked') return 'available';
  const minutesToGo = (new Date(booking.startsAt).getTime() - now.getTime()) / 60_000;
  return minutesToGo <= holdMinutes ? 'reserved' : 'available';
}

/** A waiter call or a bill: the two things that need someone at the table now. */
export function needsYou(status: FloorStatus): NeedsYou | null {
  if (status === 'needs_waiter') return 'calling';
  if (status === 'waiting_to_pay') return 'bill';
  return null;
}
