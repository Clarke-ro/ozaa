import type { Order } from '@/lib/api/types';
import { DONE_WINDOW_MS, kitchenLanes } from './kitchenLanes';

type Row = Pick<Order, 'id' | 'status' | 'createdAt' | 'updatedAt' | 'readyAt'>;
const now = Date.parse('2026-12-02T12:30:00Z');
const at = (minutesAgo: number) => new Date(now - minutesAgo * 60_000).toISOString();
const row = (
  id: string,
  status: Order['status'],
  made: number,
  changed = made,
  ready?: number,
): Row => ({
  id,
  status,
  createdAt: at(made),
  updatedAt: at(changed),
  readyAt: ready === undefined ? null : at(ready),
});

test('accepted orders wait to be cooked, oldest first; new ones are not the kitchen’s yet', () => {
  const lanes = kitchenLanes(
    [row('b', 'accepted', 2), row('a', 'accepted', 9), row('n', 'received', 1)],
    now,
  );
  expect(lanes.toCook.map((o) => o.id)).toEqual(['a', 'b']);
  expect([...lanes.cooking, ...lanes.done]).toEqual([]);
});

test('cooking orders sit in their own lane, oldest first', () => {
  const lanes = kitchenLanes([row('y', 'preparing', 3), row('x', 'preparing', 14)], now);
  expect(lanes.cooking.map((o) => o.id)).toEqual(['x', 'y']);
});

test('done shows only what turned ready in the last 10 minutes, newest first', () => {
  const lanes = kitchenLanes(
    [row('old', 'ready', 40, 30, 11), row('one', 'ready', 20, 5, 5), row('two', 'ready', 9, 1, 1)],
    now,
  );
  expect(lanes.done.map((o) => o.id)).toEqual(['two', 'one']);
  expect(DONE_WINDOW_MS).toBe(10 * 60_000);
});

test('without a ready time, done falls back to the last change', () => {
  const lanes = kitchenLanes([row('m', 'ready', 12, 3)], now);
  expect(lanes.done.map((o) => o.id)).toEqual(['m']);
});

test('served and cancelled orders never show in the kitchen', () => {
  const lanes = kitchenLanes([row('s', 'served', 5, 1, 2), row('c', 'cancelled', 5, 1)], now);
  expect([...lanes.toCook, ...lanes.cooking, ...lanes.done]).toEqual([]);
});
