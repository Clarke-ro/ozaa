import { depositFor, reservationSettingsOf } from './reservations';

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
