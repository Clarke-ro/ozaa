// Generated from src/lib/reservations.ts by scripts/sync-server-shared.mjs. Do not edit here.
import { pesewas, type Pesewas } from './brand.ts';

/** How a venue takes table bookings (Settings > Ordering > Reservations). Matches the contract. */
export type DepositMode = 'off' | 'per_guest' | 'per_booking';
export type DepositRule = { mode: DepositMode; amountPesewas: number };
export type ReservationSettings = {
  defaultMinutes: number;
  holdMinutes: number;
  deposit: DepositRule;
};

// Clarke, 9 Dec 2026: a booking keeps its table 90 minutes, and the table shows as reserved from an
// hour before. Both are the owner's to change.
const DEFAULTS: ReservationSettings = {
  defaultMinutes: 90,
  holdMinutes: 60,
  deposit: { mode: 'off', amountPesewas: 0 },
};

/** The venue's settings, or the defaults when it never saved any. */
export function reservationSettingsOf(saved: ReservationSettings | null | undefined) {
  return saved ?? DEFAULTS;
}

/**
 * The deposit a booking asks for, in pesewas. The server works this out when the booking is made
 * (the server amount wins); the app uses the same rule for the example on the settings page.
 */
export function depositFor(rule: DepositRule, partySize: number): Pesewas {
  if (rule.mode === 'off') return pesewas(0);
  if (rule.mode === 'per_booking') return pesewas(rule.amountPesewas);
  return pesewas(rule.amountPesewas * Math.max(1, partySize));
}

export type ReservationStatus = 'booked' | 'seated' | 'cancelled' | 'no_show';
export type ReservationMove = 'seat' | 'cancel' | 'no_show' | 'edit';

/** A booking's place in time: which table, from when, for how long. */
export type Slot = { tableId: string | null; startsAt: string; durationMinutes: number };

const MINUTE = 60_000;
// Guests are "due" from 15 minutes before to 15 after; after that they are late and staff may
// mark a no-show (the contract's too_early rule).
const GRACE_MINUTES = 15;

/** booked -> seated, cancelled or no-show. Those three are final; edits only while booked. */
export function canMove(status: ReservationStatus, _move: ReservationMove): boolean {
  return status === 'booked';
}

const startOf = (slot: Slot) => Date.parse(slot.startsAt);
const endOf = (slot: Slot) => startOf(slot) + slot.durationMinutes * MINUTE;

/** Two bookings clash if one starts before the other ends. Ending as the next starts is fine. */
export function overlaps(a: Slot, b: Slot): boolean {
  return startOf(a) < endOf(b) && startOf(b) < endOf(a);
}

/**
 * Whether the slot's table already has a live booking (booked or seated) at that time. A booking
 * with no table takes nothing. `ignoreId` is the booking being edited, so it never clashes with
 * itself.
 */
export function tableTaken(
  slot: Slot,
  others: readonly (Slot & { id: string; status: ReservationStatus })[],
  ignoreId?: string,
): boolean {
  if (!slot.tableId) return false;
  return others.some(
    (other) =>
      other.id !== ignoreId &&
      other.tableId === slot.tableId &&
      (other.status === 'booked' || other.status === 'seated') &&
      overlaps(slot, other),
  );
}

export type BookingTiming = 'upcoming' | 'due' | 'late';

export function bookingTiming(startsAt: string, now: Date): BookingTiming {
  const minutesPast = (now.getTime() - Date.parse(startsAt)) / MINUTE;
  if (minutesPast >= GRACE_MINUTES) return 'late';
  return minutesPast > -GRACE_MINUTES ? 'due' : 'upcoming';
}

/** The year, month, day, hour and minute on the venue's clock. */
function venueParts(at: number, timeZone: string) {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(new Date(at));
  const get = (type: string) => parts.find((part) => part.type === type)?.value ?? '00';
  return { y: get('year'), m: get('month'), d: get('day'), h: get('hour'), min: get('minute') };
}

/** "2026-12-09": the venue's own day, which is how bookings are listed. */
export function venueDay(at: number, timeZone: string): string {
  const p = venueParts(at, timeZone);
  return `${p.y}-${p.m}-${p.d}`;
}

/** "19:30" on the venue's clock. */
export function venueClock(iso: string, timeZone: string): string {
  const p = venueParts(Date.parse(iso), timeZone);
  return `${p.h}:${p.min}`;
}

/** The real moment of a venue date and time, e.g. 19:30 in Lagos is 18:30 UTC. */
export function venueMoment(date: string, time: string, timeZone: string): string {
  const asUtc = Date.parse(`${date}T${time}:00Z`);
  const p = venueParts(asUtc, timeZone);
  // The venue's clock at that instant, read as UTC, minus the instant is the zone's offset.
  const offset = Date.parse(`${p.y}-${p.m}-${p.d}T${p.h}:${p.min}:00Z`) - asUtc;
  return new Date(asUtc - offset).toISOString();
}

/** A date moved by whole days: the date bar's ‹ and ›. */
export function shiftDay(date: string, days: number): string {
  return new Date(Date.parse(`${date}T12:00:00Z`) + days * 24 * 60 * MINUTE)
    .toISOString()
    .slice(0, 10);
}

/** Breakfast before 11:00, lunch before 16:00, dinner after, on the venue's clock. */
export function mealOf(startsAt: string, timeZone: string): 'breakfast' | 'lunch' | 'dinner' {
  const hour = Number(venueParts(Date.parse(startsAt), timeZone).h);
  if (hour < 11) return 'breakfast';
  return hour < 16 ? 'lunch' : 'dinner';
}
