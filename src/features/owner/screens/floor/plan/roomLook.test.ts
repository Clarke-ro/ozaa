import { needsYou, roomLook } from './roomLook';

const NOW = new Date('2026-12-09T18:00:00Z');
const at = (minutes: number) => new Date(NOW.getTime() + minutes * 60_000).toISOString();
const table = (extra: object = {}) => ({ status: 'free' as const, nextBooking: null, ...extra });
const booked = (minutes: number) => ({
  reservationId: 'rsv_1',
  startsAt: at(minutes),
  partySize: 4,
  status: 'booked' as const,
});

describe('roomLook', () => {
  test('a free table with no booking is available', () => {
    expect(roomLook(table(), 60, NOW)).toBe('available');
  });

  test('a free table booked within the hold time is reserved', () => {
    expect(roomLook(table({ nextBooking: booked(45) }), 60, NOW)).toBe('reserved');
    expect(roomLook(table({ nextBooking: booked(60) }), 60, NOW)).toBe('reserved');
  });

  test('a booking further off leaves the table available', () => {
    expect(roomLook(table({ nextBooking: booked(61) }), 60, NOW)).toBe('available');
  });

  test('a booking whose guests are late still holds the table', () => {
    expect(roomLook(table({ nextBooking: booked(-10) }), 60, NOW)).toBe('reserved');
  });

  test('with no hold time, a table is reserved only from the booking time', () => {
    expect(roomLook(table({ nextBooking: booked(5) }), 0, NOW)).toBe('available');
    expect(roomLook(table({ nextBooking: booked(0) }), 0, NOW)).toBe('reserved');
  });

  test.each(['seated', 'ordered', 'waiting_to_pay', 'needs_waiter'] as const)(
    'a table that is %s is on dine, booking or not',
    (status) => {
      expect(roomLook(table({ status }), 60, NOW)).toBe('onDine');
      expect(roomLook(table({ status, nextBooking: booked(10) }), 60, NOW)).toBe('onDine');
    },
  );
});

describe('needsYou', () => {
  test('a waiter call and a bill need someone; nothing else does', () => {
    expect(needsYou('needs_waiter')).toBe('calling');
    expect(needsYou('waiting_to_pay')).toBe('bill');
    expect(needsYou('ordered')).toBeNull();
    expect(needsYou('seated')).toBeNull();
    expect(needsYou('free')).toBeNull();
  });
});
