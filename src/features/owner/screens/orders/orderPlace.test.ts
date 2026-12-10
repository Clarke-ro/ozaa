import type { TFunction } from 'i18next';
import type { Order } from '@/lib/api/types';
import { orderPlace, paidLabel, paymentMethodTag } from './orderPlace';

// Keys and values come back as text, so the test reads which words were picked.
const t = ((key: string, values?: Record<string, string>) =>
  values?.name
    ? `${key}:${values.name}`
    : values?.code
      ? `${key}:${values.code}`
      : values?.method
        ? `${key}:${values.method}`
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

test('a menu-link order gets an Online tag; a table order has none; a counter order gets a Counter tag', () => {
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
  expect(orderPlace(order({ tableCode: null, source: 'table', channel: 'table' }), t)).toEqual({
    where: 'ownerOrders.takeaway',
    tile: 'ownerOrders.takeawayCode',
    channel: 'counter',
  });
});

test('paidLabel names MoMo Prompt clearly instead of calling it Paid online', () => {
  expect(paidLabel(order({ paymentStatus: 'paid', paymentMethod: 'online_momo' }), t)).toBe(
    'ownerOrders.paid.by:ownerOrders.method.online_momo',
  );
  expect(paidLabel(order({ paymentStatus: 'paid', paymentMethod: 'online_card' }), t)).toBe(
    'ownerOrders.paid.online',
  );
  expect(paidLabel(order({ paymentStatus: 'paid', paymentMethod: 'cash' }), t)).toBe(
    'ownerOrders.paid.by:ownerOrders.method.cash',
  );
});

test('paymentMethodTag returns a short method badge label for paid orders and null when unpaid', () => {
  expect(paymentMethodTag(order({ paymentStatus: 'paid', paymentMethod: 'online_momo' }), t)).toBe(
    'ownerOrders.methodShort.online_momo',
  );
  expect(
    paymentMethodTag(order({ paymentStatus: 'paid', paymentMethod: 'momo_merchant' }), t),
  ).toBe('ownerOrders.methodShort.momo_merchant');
  expect(paymentMethodTag(order({ paymentStatus: 'paid', paymentMethod: 'cash' }), t)).toBe(
    'ownerOrders.methodShort.cash',
  );
  expect(paymentMethodTag(order({ paymentStatus: 'paid', paymentMethod: 'online_card' }), t)).toBe(
    'ownerOrders.methodShort.online_card',
  );
  expect(paymentMethodTag(order({ paymentStatus: 'paid', paymentMethod: 'chowdeck' }), t)).toBe(
    'ownerOrders.methodShort.chowdeck',
  );
  expect(paymentMethodTag(order({ paymentStatus: 'unpaid', paymentMethod: null }), t)).toBeNull();
});
