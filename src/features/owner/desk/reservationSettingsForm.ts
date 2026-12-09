import { parseMoneyInput } from '@/lib/money';
import {
  reservationSettingsOf,
  type DepositMode,
  type ReservationSettings,
} from '@/lib/reservations';

/** What the owner types in Settings > Ordering > Reservations. Minutes and cedis, as text. */
export type ReservationDraft = {
  defaultMinutes: string;
  holdMinutes: string;
  depositMode: DepositMode;
  depositAmount: string;
};

type Field = 'length' | 'hold' | 'amount';
export type ReservationSettingsCheck =
  { ok: true; settings: ReservationSettings } | { ok: false; field: Field };

// The contract's limits.
const LENGTH_MIN = 30;
const LENGTH_MAX = 360;
const HOLD_MAX = 240;

export function reservationDraftOf(
  saved: ReservationSettings | null | undefined,
): ReservationDraft {
  const s = reservationSettingsOf(saved);
  return {
    defaultMinutes: String(s.defaultMinutes),
    holdMinutes: String(s.holdMinutes),
    depositMode: s.deposit.mode,
    depositAmount: s.deposit.mode === 'off' ? '' : (s.deposit.amountPesewas / 100).toFixed(2),
  };
}

/** Whole minutes between min and max, or null. */
function minutes(text: string, min: number, max: number): number | null {
  if (!/^\d+$/.test(text.trim())) return null;
  const value = Number(text);
  return value >= min && value <= max ? value : null;
}

/** Checks the form and turns it into what we save. The amount only matters with a deposit on. */
export function checkReservationSettings(draft: ReservationDraft): ReservationSettingsCheck {
  const defaultMinutes = minutes(draft.defaultMinutes, LENGTH_MIN, LENGTH_MAX);
  if (defaultMinutes === null) return { ok: false, field: 'length' };
  const holdMinutes = minutes(draft.holdMinutes, 0, HOLD_MAX);
  if (holdMinutes === null) return { ok: false, field: 'hold' };
  if (draft.depositMode === 'off') {
    return {
      ok: true,
      settings: { defaultMinutes, holdMinutes, deposit: { mode: 'off', amountPesewas: 0 } },
    };
  }
  const amountPesewas = parseMoneyInput(draft.depositAmount);
  if (amountPesewas === null || amountPesewas <= 0) return { ok: false, field: 'amount' };
  return {
    ok: true,
    settings: { defaultMinutes, holdMinutes, deposit: { mode: draft.depositMode, amountPesewas } },
  };
}
