import { seatingCounts, seatingList } from './seatingList';

const NOW = new Date('2026-12-09T18:00:00Z');
const table = (code: string, status: string, extra: object = {}) => ({
  id: `tbl_${code}`,
  code,
  status: status as 'free',
  nextBooking: null,
  ...extra,
});
const soon = {
  reservationId: 'rsv_1',
  startsAt: '2026-12-09T18:30:00Z',
  partySize: 2,
  status: 'booked' as const,
};

const room = [
  table('1', 'free'),
  table('2', 'ordered'),
  table('3', 'free', { nextBooking: soon }),
  table('4', 'needs_waiter'),
  table('5', 'seated'),
  table('6', 'waiting_to_pay'),
];

test('All lists every table: needing you first, then on dine, reserved and available', () => {
  expect(seatingList(room, 'all', 60, NOW).map((item) => item.code)).toEqual([
    '4',
    '6',
    '2',
    '5',
    '3',
    '1',
  ]);
});

test('On Dine lists only tables with someone at them, needing you first', () => {
  expect(seatingList(room, 'onDine', 60, NOW).map((item) => item.code)).toEqual([
    '4',
    '6',
    '2',
    '5',
  ]);
});

test('the tabs count their tables', () => {
  expect(seatingCounts(room, 60, NOW)).toEqual({ all: 6, onDine: 4 });
});
