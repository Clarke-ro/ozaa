import { pesewas, type Pesewas } from './brand';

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
