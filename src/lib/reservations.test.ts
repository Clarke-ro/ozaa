import {
  depositFor,
  reservationSettingsOf,
  bookingTiming,
  canMove,
  mealOf,
  overlaps,
  shiftDay,
  tableTaken,
  venueClock,
  venueDay,
  venueMoment,
} from './reservations';

describe('reservationSettingsOf', () => {
  test('a venue that never saved gets 90 minutes, a 60-minute hold and no deposit', () => {
    expect(reservationSettingsOf(undefined)).toEqual({
      defaultMinutes: 90,
      holdMinutes: 60,
      deposit: { mode: 'off', amountPesewas: 0 },
    });
  });

  test('saved settings come back as they are', () => {
    const saved = {
      defaultMinutes: 120,
      holdMinutes: 30,
      deposit: { mode: 'per_guest' as const, amountPesewas: 5000 },
    };
    expect(reservationSettingsOf(saved)).toEqual(saved);
  });
});

describe('depositFor', () => {
  test('off asks for nothing, whatever the amount', () => {
    expect(depositFor({ mode: 'off', amountPesewas: 5000 }, 4)).toBe(0);
  });

  test('per guest is the amount times the party size', () => {
    expect(depositFor({ mode: 'per_guest', amountPesewas: 5000 }, 4)).toBe(20000);
  });

  test('per booking is the amount once, however many come', () => {
    expect(depositFor({ mode: 'per_booking', amountPesewas: 10000 }, 7)).toBe(10000);
  });

  test('a party size below 1 is treated as 1', () => {
    expect(depositFor({ mode: 'per_guest', amountPesewas: 5000 }, 0)).toBe(5000);
  });
});

describe('canMove', () => {
  test('a booked reservation can be seated, cancelled, marked a no-show or edited', () => {
    for (const move of ['seat', 'cancel', 'no_show', 'edit'] as const) {
      expect(canMove('booked', move)).toBe(true);
    }
  });

  test('seated, cancelled and no-show are final', () => {
    for (const status of ['seated', 'cancelled', 'no_show'] as const) {
      for (const move of ['seat', 'cancel', 'no_show', 'edit'] as const) {
        expect(canMove(status, move)).toBe(false);
      }
    }
  });
});

const slot = (startsAt: string, durationMinutes = 90, tableId: string | null = 'tbl_1') => ({
  startsAt,
  durationMinutes,
  tableId,
});

describe('overlaps', () => {
  test('two bookings clash when their times overlap', () => {
    expect(overlaps(slot('2026-12-09T18:00:00Z'), slot('2026-12-09T19:00:00Z'))).toBe(true);
  });

  test('one ending as the next starts is no clash', () => {
    expect(overlaps(slot('2026-12-09T18:00:00Z'), slot('2026-12-09T19:30:00Z'))).toBe(false);
  });
});

describe('tableTaken', () => {
  const others = [
    { id: 'rsv_a', status: 'booked' as const, ...slot('2026-12-09T18:00:00Z') },
    { id: 'rsv_b', status: 'cancelled' as const, ...slot('2026-12-09T20:00:00Z') },
    { id: 'rsv_c', status: 'booked' as const, ...slot('2026-12-09T18:00:00Z', 90, 'tbl_2') },
  ];

  test('a live booking at the same table and time takes it', () => {
    expect(tableTaken(slot('2026-12-09T18:30:00Z'), others)).toBe(true);
  });

  test('a cancelled booking, another table or no table does not', () => {
    expect(tableTaken(slot('2026-12-09T20:30:00Z'), others)).toBe(false);
    expect(tableTaken(slot('2026-12-09T18:30:00Z', 90, 'tbl_3'), others)).toBe(false);
    expect(tableTaken(slot('2026-12-09T18:30:00Z', 90, null), others)).toBe(false);
  });

  test('a booking never clashes with itself when it is edited', () => {
    expect(tableTaken(slot('2026-12-09T18:30:00Z'), others, 'rsv_a')).toBe(false);
  });
});

describe('bookingTiming', () => {
  const now = new Date('2026-12-09T18:00:00Z');
  test('more than 15 minutes away is upcoming', () => {
    expect(bookingTiming('2026-12-09T18:30:00Z', now)).toBe('upcoming');
  });
  test('within 15 minutes either side is due', () => {
    expect(bookingTiming('2026-12-09T18:10:00Z', now)).toBe('due');
    expect(bookingTiming('2026-12-09T17:50:00Z', now)).toBe('due');
  });
  test('15 minutes or more past is late, when a no-show may be marked', () => {
    expect(bookingTiming('2026-12-09T17:45:00Z', now)).toBe('late');
  });
});

describe('the venue clock', () => {
  test('mealOf reads the hour on the venue clock', () => {
    expect(mealOf('2026-12-09T08:00:00Z', 'Africa/Accra')).toBe('breakfast');
    expect(mealOf('2026-12-09T12:30:00Z', 'Africa/Accra')).toBe('lunch');
    expect(mealOf('2026-12-09T19:30:00Z', 'Africa/Accra')).toBe('dinner');
    // 10:30 UTC is 11:30 in Lagos: lunch there, breakfast in Accra.
    expect(mealOf('2026-12-09T10:30:00Z', 'Africa/Lagos')).toBe('lunch');
    expect(mealOf('2026-12-09T10:30:00Z', 'Africa/Accra')).toBe('breakfast');
  });

  test('venueDay and venueClock give the date and time on the venue clock', () => {
    const at = Date.parse('2026-12-09T23:30:00Z');
    expect(venueDay(at, 'Africa/Accra')).toBe('2026-12-09');
    expect(venueDay(at, 'Africa/Lagos')).toBe('2026-12-10');
    expect(venueClock('2026-12-09T19:05:00Z', 'Africa/Nairobi')).toBe('22:05');
  });

  test('venueMoment turns a venue date and time into the real moment', () => {
    expect(venueMoment('2026-12-09', '19:30', 'Africa/Accra')).toBe('2026-12-09T19:30:00.000Z');
    expect(venueMoment('2026-12-09', '19:30', 'Africa/Lagos')).toBe('2026-12-09T18:30:00.000Z');
  });

  test('shiftDay moves a date by whole days, across months', () => {
    expect(shiftDay('2026-12-31', 1)).toBe('2027-01-01');
    expect(shiftDay('2026-12-01', -1)).toBe('2026-11-30');
  });
});
