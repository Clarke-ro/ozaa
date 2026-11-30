import type { TFunction } from 'i18next';
import type { Order } from '@/lib/api/types';
import { orderPlace } from './orderPlace';

// Keys and values come back as text, so the test reads which words were picked.
const t = ((key: string, values?: Record<string, string>) =>
  values?.name
    ? `${key}:${values.name}`
    : values?.code
      ? `${key}:${values.code}`
      : key) as unknown as TFunction;
const order = (over: Partial<Order>) => ({ tableCode: null, contact: null, ...over }) as Order;

const kofi = { name: 'Kofi', phone: '+233241234567' };

test('a Chowdeck order says delivery and who for, with a Chowdeck tag', () => {
  const chowdeck = order({ channel: 'chowdeck', source: 'delivery', contact: kofi });
  expect(orderPlace(chowdeck, t)).toEqual({
    where: 'ownerOrders.source.deliveryFor:Kofi',
    tile: 'ownerOrders.source.chowdeckCode',
    channel: 'chowdeck',
  });
});

test('a menu-link order gets an Online tag; a table order has none', () => {
  const pickup = order({ source: 'pickup', contact: { name: 'Ama', phone: '+233241234567' } });
  expect(orderPlace(pickup, t)).toEqual({
    where: 'ownerOrders.source.pickupFor:Ama',
    tile: 'ownerOrders.source.pickupCode',
    channel: 'online',
  });
  expect(orderPlace(order({ tableCode: '3', source: 'table' }), t)).toEqual({
    where: 'ownerOrders.table:3',
    tile: '3',
    channel: null,
  });
});
