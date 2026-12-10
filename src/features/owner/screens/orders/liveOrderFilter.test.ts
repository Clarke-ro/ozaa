import type { Order } from '@/lib/api/types';
import { filterLiveOrders, orderLiveChannel } from './liveOrderFilter';

const baseOrder = (overrides: Partial<Order>): Order =>
  ({
    id: 'ord_1',
    number: 101,
    status: 'received',
    source: 'table',
    channel: 'table',
    tableCode: '4',
    paymentStatus: 'paid',
    paymentMethod: 'online_momo',
    lines: [
      { id: 'l1', name: 'Jollof Rice', quantity: 1, unitPricePesewas: 6000, totalPesewas: 6000 },
    ],
    subtotalPesewas: 6000,
    taxes: [],
    totalPesewas: 6000,
    paidPesewas: 6000,
    createdAt: '2026-12-10T12:00:00Z',
    ...overrides,
  }) as Order;

describe('orderLiveChannel', () => {
  test('classifies table, counter, online, and chowdeck orders cleanly', () => {
    expect(orderLiveChannel(baseOrder({ tableCode: '4', source: 'table', channel: 'table' }))).toBe(
      'table',
    );
    expect(
      orderLiveChannel(baseOrder({ tableCode: null, source: 'table', channel: 'table' })),
    ).toBe('counter');
    expect(
      orderLiveChannel(baseOrder({ tableCode: null, source: 'pickup', channel: 'online' })),
    ).toBe('online');
    expect(
      orderLiveChannel(baseOrder({ tableCode: null, source: 'delivery', channel: 'chowdeck' })),
    ).toBe('chowdeck');
  });
});

describe('filterLiveOrders', () => {
  const orders: Order[] = [
    baseOrder({ id: 'o1', number: 101, tableCode: '4', channel: 'table', source: 'table' }),
    baseOrder({
      id: 'o2',
      number: 102,
      tableCode: null,
      channel: 'table',
      source: 'table',
      lines: [
        {
          id: 'l2',
          menuItemId: 'item_2',
          name: 'Waakye Special',
          quantity: 2,
          unitPricePesewas: 5000,
          totalPesewas: 10000,
          paid: true,
        },
      ],
    }),
    baseOrder({
      id: 'o3',
      number: 103,
      tableCode: null,
      channel: 'online',
      source: 'pickup',
      contact: { name: 'Ama Boateng', phone: '+233240000101' },
    }),
    baseOrder({
      id: 'o4',
      number: 104,
      tableCode: null,
      channel: 'chowdeck',
      source: 'delivery',
    }),
  ];

  const whereOf = (o: Order) =>
    o.tableCode ? `Table ${o.tableCode}` : o.source === 'delivery' ? 'Delivery' : 'Counter';

  test('filters by channel', () => {
    expect(filterLiveOrders(orders, 'all', '', whereOf).map((o) => o.id)).toEqual([
      'o1',
      'o2',
      'o3',
      'o4',
    ]);
    expect(filterLiveOrders(orders, 'table', '', whereOf).map((o) => o.id)).toEqual(['o1']);
    expect(filterLiveOrders(orders, 'counter', '', whereOf).map((o) => o.id)).toEqual(['o2']);
    expect(filterLiveOrders(orders, 'online', '', whereOf).map((o) => o.id)).toEqual(['o3']);
    expect(filterLiveOrders(orders, 'chowdeck', '', whereOf).map((o) => o.id)).toEqual(['o4']);
  });

  test('filters by order number, table, guest name, or dish name', () => {
    expect(filterLiveOrders(orders, 'all', '#104', whereOf).map((o) => o.id)).toEqual(['o4']);
    expect(filterLiveOrders(orders, 'all', 'table 4', whereOf).map((o) => o.id)).toEqual(['o1']);
    expect(filterLiveOrders(orders, 'all', 'ama', whereOf).map((o) => o.id)).toEqual(['o3']);
    expect(filterLiveOrders(orders, 'all', 'waakye', whereOf).map((o) => o.id)).toEqual(['o2']);
  });
});
