import type { Reservation, ReservationInput } from '@/lib/api/types';
import { asGhanaPhone, parsePhone } from '@/lib/phone';
import { venueClock, venueDay, venueMoment } from '@/lib/reservations';

/** The Add or Edit booking sheet, as typed. Date and time are on the venue's clock. */
export type BookingDraft = {
  date: string;
  time: string;
  minutes: string;
  partySize: string;
  tableId: string | null;
  name: string;
  phone: string;
  note: string;
};

type Field = 'name' | 'phone' | 'party' | 'time' | 'length' | 'note';
export type BookingCheck = { ok: true; input: ReservationInput } | { ok: false; field: Field };

// The contract's limits.
const NAME_MAX = 60;
const NOTE_MAX = 200;
const PARTY_MAX = 30;
const LENGTH_MIN = 30;
const LENGTH_MAX = 360;
// A new booking starts at 7 pm for 2: the common dinner booking, changed in a tap.
const NEW_TIME = '19:00';
const NEW_PARTY = '2';

export function bookingDraftOf(
  saved: Reservation | null,
  defaults: { date: string; minutes: number; timeZone: string },
): BookingDraft {
  if (!saved) {
    return {
      date: defaults.date,
      time: NEW_TIME,
      minutes: String(defaults.minutes),
      partySize: NEW_PARTY,
      tableId: null,
      name: '',
      phone: '',
      note: '',
    };
  }
  return {
    date: venueDay(Date.parse(saved.startsAt), defaults.timeZone),
    time: venueClock(saved.startsAt, defaults.timeZone),
    minutes: String(saved.durationMinutes),
    partySize: String(saved.partySize),
    tableId: saved.tableId,
    name: saved.name ?? '',
    phone: saved.phone ?? '',
    note: saved.note ?? '',
  };
}

const whole = (text: string, min: number, max: number) => {
  if (!/^\d+$/.test(text.trim())) return null;
  const value = Number(text);
  return value >= min && value <= max ? value : null;
};

/**
 * Checks the sheet and turns it into what we send. The phone is optional (less personal data,
 * Act 843); when given it must be a real number, saved as E.164.
 */
export function checkBooking(
  draft: BookingDraft,
  venue: { timeZone: string; country: string },
): BookingCheck {
  const name = draft.name.trim();
  if (!name || name.length > NAME_MAX) return { ok: false, field: 'name' };
  let phone: ReservationInput['phone'] = null;
  if (draft.phone.trim()) {
    phone = asGhanaPhone(parsePhone(draft.phone, venue.country));
    if (!phone) return { ok: false, field: 'phone' };
  }
  const partySize = whole(draft.partySize, 1, PARTY_MAX);
  if (partySize === null) return { ok: false, field: 'party' };
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(draft.time)) return { ok: false, field: 'time' };
  const durationMinutes = whole(draft.minutes, LENGTH_MIN, LENGTH_MAX);
  if (durationMinutes === null) return { ok: false, field: 'length' };
  const note = draft.note.trim();
  if (note.length > NOTE_MAX) return { ok: false, field: 'note' };
  return {
    ok: true,
    input: {
      startsAt: venueMoment(draft.date, draft.time, venue.timeZone),
      durationMinutes,
      partySize,
      tableId: draft.tableId,
      name,
      phone,
      note: note || null,
    },
  };
}
