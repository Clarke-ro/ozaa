import type { ReservationStatus } from '@/lib/reservations';

type Searchable = { name: string | null; phone: string | null; tableLabel: string | null };

/**
 * The guest search on the Reservation tab. It runs here, on the day's list, so a name or phone
 * number never goes to the server in a URL (Act 843). Phones match on digits, so "020 000 0101"
 * finds +233200000101.
 */
export function matchesSearch(booking: Searchable, search: string): boolean {
  const query = search.trim().toLowerCase();
  if (!query) return true;
  const words = [booking.name, booking.tableLabel].filter(Boolean).join(' ').toLowerCase();
  if (words.includes(query)) return true;
  const digits = query.replace(/\D/g, '').replace(/^0/, '');
  return digits.length >= 3 && Boolean(booking.phone?.replace(/\D/g, '').includes(digits));
}

const OPEN: readonly ReservationStatus[] = ['booked'];

/** Bookings still to come first, by time; then seated, cancelled and no-shows, by time. */
export function bookingOrder<T extends { status: ReservationStatus; startsAt: string }>(
  list: readonly T[],
): T[] {
  const rank = (b: T) => (OPEN.includes(b.status) ? 0 : 1);
  return [...list].sort((a, b) => rank(a) - rank(b) || a.startsAt.localeCompare(b.startsAt));
}

/** The Reservation tab's count: bookings still to come. */
export function bookingCount(list: readonly { status: ReservationStatus }[]): number {
  return list.filter((b) => OPEN.includes(b.status)).length;
}
