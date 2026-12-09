import type { RoomLook } from './roomLook';

export type TableShape = 'square' | 'wide';
export type ChairSide = 'top' | 'bottom' | 'left' | 'right';

// Seats a square table holds; more than this is drawn wide (Clarke's picture: 2 to 4 square,
// 6 to 10 wide).
const SQUARE_MAX = 4;
// A table with no seat count yet is drawn as a 4-seat square.
const UNKNOWN_SEATS = 4;
// A wide table gets a chair at each end from this many seats, as the picture's big tables do.
const ENDS_FROM = 6;

export function tableShape(seats: number): TableShape {
  return seats <= SQUARE_MAX ? 'square' : 'wide';
}

/**
 * One chair per seat, in the order they fill up as guests sit down. A square table: left, right,
 * top, bottom. A wide table: along the long sides first (top, bottom, top, bottom… from the
 * left), then one at each end.
 */
export function chairsFor(seats: number): { side: ChairSide }[] {
  if (tableShape(seats) === 'square') {
    const order: ChairSide[] = ['left', 'right', 'top', 'bottom'];
    return order.slice(0, seats).map((side) => ({ side }));
  }
  const ends = seats >= ENDS_FROM ? 2 : 0;
  const long: { side: ChairSide }[] = Array.from({ length: seats - ends }, (_, index) => ({
    side: index % 2 === 0 ? 'top' : 'bottom',
  }));
  const endChairs: { side: ChairSide }[] = ends ? [{ side: 'left' }, { side: 'right' }] : [];
  return [...long, ...endChairs];
}

/** The seat count to draw: the table's own, or 4 when it has none yet. */
export function seatsToDraw(seats: number | null | undefined): number {
  return seats ?? UNKNOWN_SEATS;
}

/**
 * How many chairs to fill. A booking says how many came; a free table has nobody. Walk-ins
 * have no count, so every chair is filled: the table is taken.
 */
export function partyOf(
  table: { seats?: number | null; nextBooking?: { partySize: number } | null },
  look: RoomLook,
): number {
  if (table.nextBooking && look !== 'available') return table.nextBooking.partySize;
  return look === 'available' ? 0 : seatsToDraw(table.seats);
}
