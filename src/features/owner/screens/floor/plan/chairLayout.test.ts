import { chairsFor, partyOf, tableShape } from './chairLayout';

const sides = (seats: number) => {
  const count = { top: 0, bottom: 0, left: 0, right: 0 };
  for (const chair of chairsFor(seats)) count[chair.side] += 1;
  return count;
};

test('4 seats or fewer is a square table; 5 or more is wide', () => {
  expect(tableShape(1)).toBe('square');
  expect(tableShape(4)).toBe('square');
  expect(tableShape(5)).toBe('wide');
  expect(tableShape(20)).toBe('wide');
});

test('a square table puts its chairs on each side: left and right first', () => {
  expect(sides(1)).toEqual({ top: 0, bottom: 0, left: 1, right: 0 });
  expect(sides(2)).toEqual({ top: 0, bottom: 0, left: 1, right: 1 });
  expect(sides(3)).toEqual({ top: 1, bottom: 0, left: 1, right: 1 });
  expect(sides(4)).toEqual({ top: 1, bottom: 1, left: 1, right: 1 });
});

test('a wide table seats people along its long sides, with one at each end from 6', () => {
  expect(sides(5)).toEqual({ top: 3, bottom: 2, left: 0, right: 0 });
  expect(sides(6)).toEqual({ top: 2, bottom: 2, left: 1, right: 1 });
  expect(sides(8)).toEqual({ top: 3, bottom: 3, left: 1, right: 1 });
  // The picture's big table: four on each side and one at each end.
  expect(sides(10)).toEqual({ top: 4, bottom: 4, left: 1, right: 1 });
  expect(sides(20)).toEqual({ top: 9, bottom: 9, left: 1, right: 1 });
});

test('every seat gets a chair', () => {
  for (let seats = 1; seats <= 20; seats += 1) expect(chairsFor(seats)).toHaveLength(seats);
});

test('a wide table fills the long sides first, left to right, then the ends', () => {
  const order = chairsFor(10).map((chair) => chair.side);
  expect(order.slice(0, 8).every((side) => side === 'top' || side === 'bottom')).toBe(true);
  expect(order.slice(8)).toEqual(['left', 'right']);
});

describe('partyOf', () => {
  const booking = { reservationId: 'rsv_1', startsAt: '', partySize: 3, status: 'seated' as const };

  test('a booking says how many are at the table', () => {
    expect(partyOf({ seats: 6, nextBooking: booking }, 'onDine')).toBe(3);
    expect(partyOf({ seats: 6, nextBooking: booking }, 'reserved')).toBe(3);
  });

  test('a free table has nobody', () => {
    expect(partyOf({ seats: 6, nextBooking: null }, 'available')).toBe(0);
  });

  test('walk-ins with no booking fill every chair, as we do not know how many sat down', () => {
    expect(partyOf({ seats: 6, nextBooking: null }, 'onDine')).toBe(6);
  });

  test('a table with no seat count is drawn as 4', () => {
    expect(partyOf({ seats: null, nextBooking: null }, 'onDine')).toBe(4);
  });
});
