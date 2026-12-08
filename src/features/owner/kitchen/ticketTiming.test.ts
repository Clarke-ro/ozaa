import type { Order } from '@/lib/api/types';
import { KITCHEN_TARGET_MIN, ticketTiming } from './ticketTiming';

type Row = Pick<Order, 'status' | 'createdAt' | 'updatedAt' | 'readyAt'>;
const now = Date.parse('2026-12-08T12:30:00Z');
const at = (minutesAgo: number) => new Date(now - minutesAgo * 60_000).toISOString();
const row = (status: Order['status'], made: number, ready?: number, changed = made): Row => ({
  status,
  createdAt: at(made),
  updatedAt: at(changed),
  readyAt: ready === undefined ? null : at(ready),
});

test('the target is 20 minutes, the same as the red line on the Orders board', () => {
  expect(KITCHEN_TARGET_MIN).toBe(20);
});

test('an order on time fills the bar by the share of the target used', () => {
  expect(ticketTiming(row('accepted', 5), now)).toEqual({
    kind: 'on_time',
    minutes: 5,
    target: 20,
    share: 0.25,
  });
});

test('whole minutes only: 12 min 59 s counts as 12', () => {
  const order = { ...row('preparing', 0), createdAt: new Date(now - 779_000).toISOString() };
  expect(ticketTiming(order, now)).toMatchObject({ kind: 'on_time', minutes: 12 });
});

test('exactly on the target is still on time, with a full bar', () => {
  expect(ticketTiming(row('preparing', 20), now)).toEqual({
    kind: 'on_time',
    minutes: 20,
    target: 20,
    share: 1,
  });
});

test('past the target it is late, by the minutes over', () => {
  expect(ticketTiming(row('preparing', 25), now)).toEqual({
    kind: 'late',
    minutes: 25,
    target: 20,
    lateBy: 5,
  });
});

test('a clock running ahead of the server never shows a negative time', () => {
  expect(ticketTiming(row('accepted', -3), now)).toMatchObject({ kind: 'on_time', minutes: 0 });
});

test('a finished order stops the clock when it turned ready, and says how early', () => {
  // Made 30 min ago, ready 15 min ago: took 15, 5 under the target. Now does not matter.
  expect(ticketTiming(row('ready', 30, 15), now)).toEqual({
    kind: 'done_on_time',
    minutes: 15,
    earlyBy: 5,
  });
});

test('a finished order that took longer than the target says by how much', () => {
  expect(ticketTiming(row('ready', 40, 12), now)).toEqual({
    kind: 'done_late',
    minutes: 28,
    lateBy: 8,
  });
});

test('without a ready time, a finished order uses its last change (the mock)', () => {
  expect(ticketTiming(row('ready', 18, undefined, 6), now)).toEqual({
    kind: 'done_on_time',
    minutes: 12,
    earlyBy: 8,
  });
});

test('another target can be passed in', () => {
  expect(ticketTiming(row('accepted', 12), now, 10)).toMatchObject({ kind: 'late', lateBy: 2 });
});
