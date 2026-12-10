import type { Order } from '@/lib/api/types';
import { allDayTally } from './allDayTally';

const order = (
  id: string,
  status: Order['status'],
  lines: { id: string; name: string; quantity: number }[],
): Order =>
  ({
    id,
    status,
    lines: lines.map((l) => ({
      ...l,
      menuItemId: l.id,
      unitPricePesewas: 5000,
      totalPesewas: 5000 * l.quantity,
      paid: true,
    })),
  }) as Order;

describe('allDayTally', () => {
  test('sums active accepted and preparing lines and excludes ready or struck-off lines', () => {
    const orders: Order[] = [
      order('o1', 'accepted', [
        { id: 'l1', name: 'Jollof & chicken', quantity: 2 },
        { id: 'l2', name: 'Kelewele', quantity: 1 },
      ]),
      order('o2', 'preparing', [
        { id: 'l3', name: 'Jollof & chicken', quantity: 3 },
        { id: 'l4', name: 'Banku & tilapia', quantity: 2 },
      ]),
      order('o3', 'ready', [{ id: 'l5', name: 'Jollof & chicken', quantity: 4 }]),
    ];

    expect(allDayTally(orders, new Set(['l2']))).toEqual([
      { name: 'Jollof & chicken', quantity: 5 },
      { name: 'Banku & tilapia', quantity: 2 },
    ]);
  });

  test('returns empty list when nothing is active', () => {
    expect(allDayTally([], new Set())).toEqual([]);
  });
});
