import type { Order } from '@/lib/api/types';
import {
  HISTORY_STATUSES,
  groupByDay,
  historyChannel,
  historyTotals,
  itemsLine,
  searchOrders,
} from './orderHistory';

const order = (over: Partial<Order>): Order =>
  ({
    id: 'o',
    number: 1,
    status: 'served',
    createdAt: '2026-12-07T12:00:00Z',
    paidPesewas: 0,
    totalPesewas: 0,
    lines: [],
    ...over,
  }) as Order;

describe('HISTORY_STATUSES', () => {
  it('is finished orders only: served and rejected (cancelled)', () => {
    expect(HISTORY_STATUSES.all).toEqual(['served', 'cancelled']);
    expect(HISTORY_STATUSES.served).toEqual(['served']);
    expect(HISTORY_STATUSES.rejected).toEqual(['cancelled']);
  });
});

describe('searchOrders', () => {
  const orders = [
    order({ id: 'a', number: 41, tableCode: '9' }),
    order({ id: 'b', number: 9, tableCode: '3' }),
    order({ id: 'c', number: 40 }),
  ];
  const where = (o: Order) => (o.tableCode ? `Table ${o.tableCode}` : 'Pickup · Kofi');

  it('keeps everything for an empty search', () => {
    expect(searchOrders(orders, '  ', where)).toHaveLength(3);
  });

  it('finds an order by its number, with or without #', () => {
    expect(searchOrders(orders, '#41', where).map((o) => o.id)).toEqual(['a']);
    expect(searchOrders(orders, '40', where).map((o) => o.id)).toEqual(['c']);
  });

  it('a bare number also finds that table', () => {
    expect(searchOrders(orders, '9', where).map((o) => o.id)).toEqual(['a', 'b']);
  });

  it('finds by name or place, ignoring case', () => {
    expect(searchOrders(orders, 'kofi', where).map((o) => o.id)).toEqual(['c']);
    expect(searchOrders(orders, 'table 3', where).map((o) => o.id)).toEqual(['b']);
  });
});

describe('groupByDay', () => {
  it('groups by the venue day, newest day and newest order first', () => {
    const orders = [
      order({ id: 'a', createdAt: '2026-12-06T21:10:00Z' }),
      order({ id: 'b', createdAt: '2026-12-07T08:00:00Z' }),
      order({ id: 'c', createdAt: '2026-12-07T12:00:00Z' }),
    ];
    const days = groupByDay(orders, 'Africa/Accra');
    expect(days.map((d) => d.day)).toEqual(['2026-12-07', '2026-12-06']);
    expect(days[0]!.orders.map((o) => o.id)).toEqual(['c', 'b']);
  });

  it('uses the venue time zone, not UTC', () => {
    // 23:30 UTC on 6 Dec is already 7 Dec in Nairobi (UTC+3).
    const days = groupByDay([order({ createdAt: '2026-12-06T23:30:00Z' })], 'Africa/Nairobi');
    expect(days[0]!.day).toBe('2026-12-07');
  });
});

describe('historyTotals', () => {
  it('counts orders and adds up only money actually paid', () => {
    const totals = historyTotals([
      order({ paidPesewas: 15000, totalPesewas: 15000 }),
      order({ paidPesewas: 0, totalPesewas: 11000 }),
      order({ status: 'cancelled', paidPesewas: 0, totalPesewas: 4000 }),
    ]);
    expect(totals).toEqual({ count: 3, paidPesewas: 15000 });
  });
});

describe('itemsLine', () => {
  it('reads like the ticket: "2× Jollof, Sobolo"', () => {
    const lines = [
      { name: 'Jollof', quantity: 2 },
      { name: 'Sobolo', quantity: 1 },
    ] as Order['lines'];
    expect(itemsLine(lines)).toBe('2× Jollof, Sobolo');
  });
});

describe('historyChannel', () => {
  it('names where an order came in', () => {
    expect(historyChannel(order({ tableCode: '4' }))).toBe('table');
    expect(historyChannel(order({ source: 'pickup' }))).toBe('pickup');
    expect(historyChannel(order({ source: 'delivery' }))).toBe('delivery');
    expect(historyChannel(order({ source: 'delivery', channel: 'chowdeck' }))).toBe('chowdeck');
    // Staff typed it at the counter, with no table.
    expect(historyChannel(order({ tableCode: null, source: 'table' }))).toBe('counter');
  });
});
