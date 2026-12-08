import type { Order } from '@/lib/api/types';
import { kitchenGrid } from './kitchenGrid';

type Row = Pick<
  Order,
  'id' | 'number' | 'status' | 'createdAt' | 'updatedAt' | 'readyAt' | 'tableCode' | 'contact'
> & { lines: { name: string }[] };

const now = Date.parse('2026-12-08T12:30:00Z');
const at = (minutesAgo: number) => new Date(now - minutesAgo * 60_000).toISOString();
let next = 1;
const row = (
  id: string,
  status: Order['status'],
  made: number,
  more: Partial<Row> & { ready?: number } = {},
): Row => {
  const { ready, ...rest } = more;
  return {
    id,
    number: next++,
    status,
    createdAt: at(made),
    updatedAt: at(ready ?? made),
    readyAt: ready === undefined ? null : at(ready),
    tableCode: null,
    contact: null,
    lines: [],
    ...rest,
  };
};

const sample = [
  row('cook-new', 'accepted', 3),
  row('cook-late', 'accepted', 26),
  row('pan', 'preparing', 8),
  row('pan-late', 'preparing', 22),
  row('done', 'ready', 30, { ready: 4 }),
  row('done-old', 'ready', 60, { ready: 15 }),
  row('counter', 'received', 1),
];
const ids = (rows: readonly Row[]) => rows.map((o) => o.id);

test('counts each chip; late counts orders still cooking or to cook past the target', () => {
  expect(kitchenGrid(sample, now, 'all', '').counts).toEqual({
    all: 5,
    toCook: 2,
    cooking: 2,
    late: 2,
    done: 1,
  });
});

test('all shows open tickets oldest first (so late ones lead), then done newest first', () => {
  const later = row('done-2', 'ready', 9, { ready: 1 });
  expect(ids(kitchenGrid([...sample, later], now, 'all', '').tickets)).toEqual([
    'cook-late',
    'pan-late',
    'pan',
    'cook-new',
    'done-2',
    'done',
  ]);
});

test('a chip shows only its tickets', () => {
  expect(ids(kitchenGrid(sample, now, 'toCook', '').tickets)).toEqual(['cook-late', 'cook-new']);
  expect(ids(kitchenGrid(sample, now, 'cooking', '').tickets)).toEqual(['pan-late', 'pan']);
  expect(ids(kitchenGrid(sample, now, 'late', '').tickets)).toEqual(['cook-late', 'pan-late']);
  expect(ids(kitchenGrid(sample, now, 'done', '').tickets)).toEqual(['done']);
});

test('search finds the order number, with or without #', () => {
  const orders = [row('a', 'accepted', 2, { number: 24 }), row('b', 'accepted', 2, { number: 7 })];
  expect(ids(kitchenGrid(orders, now, 'all', '24').tickets)).toEqual(['a']);
  expect(ids(kitchenGrid(orders, now, 'all', ' #7 ').tickets)).toEqual(['b']);
});

test('search finds the table, the customer name or a dish, in any case', () => {
  const orders = [
    row('t', 'accepted', 2, { tableCode: 'T12' }),
    row('n', 'accepted', 2, { contact: { name: 'Ama Owusu', phone: '+233200000000' } }),
    row('d', 'preparing', 2, { lines: [{ name: 'Jollof rice' }] }),
  ];
  expect(ids(kitchenGrid(orders, now, 'all', 't12').tickets)).toEqual(['t']);
  expect(ids(kitchenGrid(orders, now, 'all', 'ama').tickets)).toEqual(['n']);
  expect(ids(kitchenGrid(orders, now, 'all', 'JOLLOF').tickets)).toEqual(['d']);
});

test('search never looks at the phone number (it is not shown in the kitchen)', () => {
  const orders = [row('n', 'accepted', 2, { contact: { name: 'Kofi', phone: '+233241234567' } })];
  expect(kitchenGrid(orders, now, 'all', '0241234567').tickets).toEqual([]);
});

test('the chip counts ignore the search, so they always describe the whole kitchen', () => {
  expect(kitchenGrid(sample, now, 'all', 'nothing matches').counts.all).toBe(5);
});
