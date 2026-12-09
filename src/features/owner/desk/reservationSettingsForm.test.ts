import { checkReservationSettings, reservationDraftOf } from './reservationSettingsForm';

const draft = {
  defaultMinutes: '90',
  holdMinutes: '60',
  depositMode: 'per_guest' as const,
  depositAmount: '50',
};

test('a venue that never saved starts with the defaults and no deposit', () => {
  expect(reservationDraftOf(undefined)).toEqual({
    defaultMinutes: '90',
    holdMinutes: '60',
    depositMode: 'off',
    depositAmount: '',
  });
});

test('saved settings fill the form, money in cedis', () => {
  expect(
    reservationDraftOf({
      defaultMinutes: 120,
      holdMinutes: 30,
      deposit: { mode: 'per_booking', amountPesewas: 10050 },
    }),
  ).toEqual({
    defaultMinutes: '120',
    holdMinutes: '30',
    depositMode: 'per_booking',
    depositAmount: '100.50',
  });
});

test('a full form becomes the settings to save, in pesewas', () => {
  expect(checkReservationSettings(draft)).toEqual({
    ok: true,
    settings: {
      defaultMinutes: 90,
      holdMinutes: 60,
      deposit: { mode: 'per_guest', amountPesewas: 5000 },
    },
  });
});

test('a booking is 30 to 360 minutes', () => {
  expect(checkReservationSettings({ ...draft, defaultMinutes: '20' })).toEqual({
    ok: false,
    field: 'length',
  });
  expect(checkReservationSettings({ ...draft, defaultMinutes: '400' })).toEqual({
    ok: false,
    field: 'length',
  });
  expect(checkReservationSettings({ ...draft, defaultMinutes: 'abc' })).toEqual({
    ok: false,
    field: 'length',
  });
});

test('the hold is 0 to 240 minutes', () => {
  expect(checkReservationSettings({ ...draft, holdMinutes: '0' }).ok).toBe(true);
  expect(checkReservationSettings({ ...draft, holdMinutes: '241' })).toEqual({
    ok: false,
    field: 'hold',
  });
});

test('a deposit needs an amount above zero', () => {
  expect(checkReservationSettings({ ...draft, depositAmount: '' })).toEqual({
    ok: false,
    field: 'amount',
  });
  expect(checkReservationSettings({ ...draft, depositAmount: '0' })).toEqual({
    ok: false,
    field: 'amount',
  });
  expect(checkReservationSettings({ ...draft, depositAmount: '-5' })).toEqual({
    ok: false,
    field: 'amount',
  });
});

test('with no deposit, the amount box is ignored and saved as 0', () => {
  expect(checkReservationSettings({ ...draft, depositMode: 'off', depositAmount: 'x' })).toEqual({
    ok: true,
    settings: { defaultMinutes: 90, holdMinutes: 60, deposit: { mode: 'off', amountPesewas: 0 } },
  });
});
