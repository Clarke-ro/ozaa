import { bookingCount, bookingOrder, matchesSearch } from './bookingSearch';

const booking = (extra: object = {}) => ({
  name: 'Efua Owusu',
  phone: '+233200000101' as string | null,
  tableLabel: 'Table 1',
  status: 'booked' as const,
  startsAt: '2026-12-09T19:00:00Z',
  ...extra,
});

test('blank search matches everyone', () => {
  expect(matchesSearch(booking(), '  ')).toBe(true);
});

test('search finds a name, ignoring case and extra spaces', () => {
  expect(matchesSearch(booking(), '  efua ')).toBe(true);
  expect(matchesSearch(booking(), 'owusu')).toBe(true);
  expect(matchesSearch(booking(), 'kojo')).toBe(false);
});

test('search finds a phone by its digits, typed the local way or not', () => {
  expect(matchesSearch(booking(), '0101')).toBe(true);
  expect(matchesSearch(booking(), '020 000 0101')).toBe(true);
  expect(matchesSearch(booking({ phone: null }), '0101')).toBe(false);
});

test('search finds a table', () => {
  expect(matchesSearch(booking(), 'table 1')).toBe(true);
});

test('bookings to come first by time, then the closed ones', () => {
  const list = [
    booking({ name: 'Late cancel', status: 'cancelled', startsAt: '2026-12-09T18:00:00Z' }),
    booking({ name: 'Second', startsAt: '2026-12-09T20:00:00Z' }),
    booking({ name: 'Seated', status: 'seated', startsAt: '2026-12-09T17:00:00Z' }),
    booking({ name: 'First', startsAt: '2026-12-09T19:00:00Z' }),
  ];
  expect(bookingOrder(list).map((b) => b.name)).toEqual([
    'First',
    'Second',
    'Seated',
    'Late cancel',
  ]);
});

test('the tab counts bookings still to come', () => {
  expect(
    bookingCount([booking(), booking({ status: 'seated' }), booking({ status: 'no_show' })]),
  ).toBe(1);
});
