import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import type { ChannelMenu } from '../../shared/channelMenu.ts';
import {
  bulkUploadBody,
  eventKey,
  moveFromEvent,
  orderFromWebhook,
  verifyChowdeckSignature,
} from './rules.ts';

const SECRET = 'hook_secret_for_tests';
const sign = (raw: string, secret = SECRET) =>
  createHmac('sha256', secret).update(raw).digest('hex');

test('signature: only the hex HMAC of the exact body with the webhook secret passes', () => {
  const raw = '{"category":"ORDER_CREATED"}';
  assert.equal(verifyChowdeckSignature(raw, sign(raw), SECRET), true);
  assert.equal(verifyChowdeckSignature(raw, sign(raw, 'someone_else'), SECRET), false);
  assert.equal(verifyChowdeckSignature(`${raw} `, sign(raw), SECRET), false);
  assert.equal(verifyChowdeckSignature(raw, undefined, SECRET), false);
  assert.equal(verifyChowdeckSignature(raw, 'short', SECRET), false);
});

const menu: ChannelMenu = {
  sections: [
    { ref: 'cat_mains', name: 'Mains', rank: 0 },
    { ref: 'cat_drinks', name: 'Drinks', rank: 1 },
  ],
  dishes: [
    {
      ref: 'itm_jollof--mo_large',
      itemId: 'itm_jollof',
      sectionRef: 'cat_mains',
      name: 'Jollof & chicken · Large',
      description: 'Smoky party jollof',
      pricePesewas: 7_800,
      inStock: true,
      rank: 0,
      photoUrl: 'https://cdn.example/jollof.jpg',
      droppedAddOns: false,
    },
    {
      ref: 'itm_sobolo',
      itemId: 'itm_sobolo',
      sectionRef: 'cat_drinks',
      name: 'Sobolo',
      description: '',
      pricePesewas: 1_500,
      inStock: false,
      rank: 0,
      photoUrl: null,
      droppedAddOns: false,
    },
  ],
  problems: [],
};

test('menu: every dish with its section inline, prices in pesewas, our ids as references', () => {
  assert.deepEqual(bulkUploadBody(menu), {
    items: [
      {
        reference: 'itm_jollof--mo_large',
        name: 'Jollof & chicken · Large',
        description: 'Smoky party jollof',
        category: { reference: 'cat_mains', name: 'Mains', rank: 0 },
        price: 7_800,
        in_stock: true,
        rank: 0,
        images: [{ path: 'https://cdn.example/jollof.jpg' }],
      },
      {
        reference: 'itm_sobolo',
        name: 'Sobolo',
        description: '',
        category: { reference: 'cat_drinks', name: 'Drinks', rank: 1 },
        price: 1_500,
        in_stock: false,
        rank: 0,
        images: [],
      },
    ],
  });
});

const created = {
  category: 'ORDER_CREATED',
  description: 'New order',
  payload: {
    id: 1453,
    reference: 'CD-1453',
    status: 'received',
    total_price: 25_000,
    delivery_price: 1_500,
    currency: 'GHS',
    created_at: '2026-11-16T12:00:00.000Z',
    customer: {
      first_name: 'Kofi',
      last_name: 'Mensah',
      email: 'kofi@example.com',
      phone: '0241234567',
      country_code: null,
    },
    customer_address: { pretty_name: '12 Oxford St, Osu, Accra', country: 'GH' },
    items: [
      {
        name: 'Jollof & chicken · Large',
        reference: 'itm_jollof--mo_large',
        type: 'item',
        quantity: 2,
        price_per_quantity: 7_800,
      },
      {
        name: 'Sobolo',
        reference: 'itm_sobolo',
        type: 'item',
        quantity: 1,
        price_per_quantity: 1_500,
      },
    ],
    vendor_information: { reference: 'mamas-osu' },
  },
};

test("order: lines on our dishes at Chowdeck's prices, paid by Chowdeck, contact on the order only", () => {
  const order = orderFromWebhook(created.payload, { now: Date.parse('2026-11-16T12:00:30Z') });
  assert.ok(order);
  assert.equal(order.externalRef, 'CD-1453');
  assert.deepEqual(
    order.lines.map((l) => [l.menuItemId, l.name, l.quantity, l.unitPricePesewas, l.totalPesewas]),
    [
      ['itm_jollof', 'Jollof & chicken · Large', 2, 7_800, 15_600],
      ['itm_sobolo', 'Sobolo', 1, 1_500, 1_500],
    ],
  );
  // The venue's share is the food. Chowdeck keeps its delivery fee and service charges.
  assert.equal(order.subtotalPesewas, 17_100);
  assert.equal(order.totalPesewas, 17_100);
  assert.deepEqual(order.contact, { name: 'Kofi Mensah', phone: '+233241234567' });
  assert.equal(order.deliveryAddress, '12 Oxford St, Osu, Accra');
  // We never keep the email (connectors-plan section 2).
  assert.doesNotMatch(JSON.stringify(order), /kofi@example/);
  // Chowdeck hasn't said when it auto-rejects: 10 minutes after the order is our default.
  assert.equal(order.acceptBy, Date.parse('2026-11-16T12:10:00Z'));
});

test('order: a phone we cannot read leaves the contact off rather than saving a wrong one', () => {
  const odd = { ...created.payload, customer: { ...created.payload.customer, phone: '12' } };
  assert.equal(orderFromWebhook(odd, { now: 0 })?.contact, null);
});

test('order: no items or no reference is not an order', () => {
  assert.equal(orderFromWebhook({ ...created.payload, items: [] }, { now: 0 }), null);
  assert.equal(orderFromWebhook({ ...created.payload, reference: '' }, { now: 0 }), null);
});

test('events: picked up and delivered mean served; Chowdeck rejecting means cancelled', () => {
  assert.equal(moveFromEvent('ORDER_PICKED_UP', 'picked'), 'served');
  assert.equal(moveFromEvent('ORDER_ARRIVED_AT_CUSTOMER_LOCATION', 'arrived'), 'served');
  assert.equal(moveFromEvent('ORDER_COMPLETE', 'completed'), 'served');
  assert.equal(moveFromEvent('ORDER_COMPLETE', 'success'), 'served');
  assert.equal(moveFromEvent('ORDER_UPDATED', 'rejected'), 'cancelled');
  assert.equal(moveFromEvent('ORDER_ASSIGNED', 'preparing'), null);
  assert.equal(moveFromEvent('ORDER_AWAITING_PICKUP', 'awaiting_pickup'), null);
});

test('events: the inbox key is the order and the event, so a retry is the same key', () => {
  assert.equal(eventKey('CD-1453', 'ORDER_CREATED'), 'CD-1453:ORDER_CREATED');
});
