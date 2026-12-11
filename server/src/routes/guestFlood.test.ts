import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { createApp } from '../app.ts';
import { expectContract } from '../contract/contract.ts';
import { seedSamples } from '../db/seedSamples.ts';
import { testDb } from '../db/testDb.ts';
import type { GuestLimits } from '../http/rateLimit.ts';
import type { PaymentService } from '../payments.ts';
import { scanOf } from './testHelpers.ts';

/** A guest app with small caps, so a test can reach each one in a few requests. */
async function setup(guestLimits: GuestLimits) {
  const db = await testDb();
  await seedSamples(db);
  const app = createApp({
    guest: {
      db,
      guestSecret: 'test-guest-secret-that-is-long-enough',
      now: () => Date.parse('2026-11-16T12:00:00Z'),
    },
    payments: {} as PaymentService,
    allowedOrigins: [],
    log: () => undefined,
    ping: async () => undefined,
    guestLimits,
  });
  const call = async (method: string, path: string, body: unknown, ip: string, token?: string) => {
    const res = await app.request(`/v1${path}`, {
      method,
      headers: {
        'Content-Type': 'application/json',
        'x-forwarded-for': `9.9.9.9, ${ip}`,
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
    const text = await res.text();
    return { status: res.status, json: text ? JSON.parse(text) : null };
  };
  const visit = async (ip: string, tableCode?: string) => {
    const res = await call(
      'POST',
      '/guest-sessions',
      tableCode ? await scanOf(db, 'mamas-kitchen', tableCode) : { venueSlug: 'mamas-kitchen' },
      ip,
    );
    assert.equal(res.status, 201);
    return res.json.guestToken as string;
  };
  const dish = (await call('GET', '/venues/mamas-kitchen/menu', undefined, '7.7.7.7')).json
    .items[0];
  const order = (token: string, ip: string, extra: Record<string, unknown> = {}) =>
    call(
      'POST',
      '/orders',
      { clientOrderId: randomUUID(), lines: [{ menuItemId: dish.id, quantity: 1 }], ...extra },
      ip,
      token,
    );
  const pickup = {
    fulfilment: { type: 'pickup', contact: { name: 'Ama', phone: '+233241234567' } },
  };
  return { db, call, visit, order, pickup };
}

test('visits without a table are capped per address; table visits from the same Wi-Fi are not', async () => {
  const { call, db, visit } = await setup({ linkVisitsPerMinute: 3 });
  for (let i = 0; i < 3; i += 1) await visit('1.1.1.1');
  const blocked = await call('POST', '/guest-sessions', { venueSlug: 'mamas-kitchen' }, '1.1.1.1');
  assert.equal(blocked.status, 429);
  expectContract('createGuestSession', 429, blocked.json);
  // Another address can still open the link, and the dining room behind 1.1.1.1 still scans in.
  await visit('2.2.2.2');
  for (const table of ['1', '2', '3', '4', '5']) {
    const scan = await call(
      'POST',
      '/guest-sessions',
      await scanOf(db, 'mamas-kitchen', table),
      '1.1.1.1',
    );
    assert.equal(scan.status, 201);
  }
});

test('one address can hold only so many open orders, across all its visits', async () => {
  const { visit, order, pickup } = await setup({
    linkOrdersPerIpPerHour: 2,
    tableOrdersPerIpPerHour: 3,
  });
  // Link orders: a new visit each time does not reset the count.
  assert.equal((await order(await visit('1.1.1.1'), '1.1.1.1', pickup)).status, 201);
  assert.equal((await order(await visit('1.1.1.1'), '1.1.1.1', pickup)).status, 201);
  const held = await order(await visit('1.1.1.1'), '1.1.1.1', pickup);
  assert.equal(held.status, 429);
  expectContract('createOrder', 429, held.json);
  assert.equal((await order(await visit('2.2.2.2'), '2.2.2.2', pickup)).status, 201);

  // Table orders have their own, larger cap, shared by every table on that address.
  const tables = await Promise.all(['1', '2', '3', '4'].map((code) => visit('3.3.3.3', code)));
  for (const token of tables.slice(0, 3)) assert.equal((await order(token, '3.3.3.3')).status, 201);
  assert.equal((await order(tables[3]!, '3.3.3.3')).status, 429);
});

test('promo codes that do not work are limited per address and per venue', async () => {
  const { visit, order } = await setup({ promoFailsPerIp: 2, promoFailsPerVenue: 3 });
  const guest = await visit('1.1.1.1', '1');
  assert.equal(
    (await order(guest, '1.1.1.1', { promoCode: 'GUESS1' })).json.code,
    'promo_not_valid',
  );
  assert.equal(
    (await order(guest, '1.1.1.1', { promoCode: 'GUESS2' })).json.code,
    'promo_not_valid',
  );
  const stopped = await order(guest, '1.1.1.1', { promoCode: 'GUESS3' });
  assert.equal(stopped.status, 429);
  expectContract('createOrder', 429, stopped.json);
  assert.equal(stopped.json.code, 'promo_tries');
  // The same guest can still order without a code.
  assert.equal((await order(guest, '1.1.1.1')).status, 201);

  // A second address adds one more wrong code; the venue is then at its limit for everyone.
  const other = await visit('2.2.2.2', '2');
  assert.equal(
    (await order(other, '2.2.2.2', { promoCode: 'GUESS4' })).json.code,
    'promo_not_valid',
  );
  const third = await visit('4.4.4.4', '3');
  assert.equal((await order(third, '4.4.4.4', { promoCode: 'GUESS5' })).json.code, 'promo_tries');
  assert.equal((await order(third, '4.4.4.4')).status, 201);
});
