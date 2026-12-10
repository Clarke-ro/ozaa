import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import { eq } from 'drizzle-orm';
import * as schema from '../../db/schema.ts';
import { TEST_KEY } from '../../routes/testHelpers.ts';
import { venueChowdeck } from '../../venues/venueChowdeck.ts';
import { as, OWNER, ownerSetup } from '../../routes/ownerTestSetup.ts';

const owner = as('user_owner', OWNER);
const HOOK = 'whsec_for_tests_42';

async function setUp({ enabled = true } = {}) {
  const world = await ownerSetup({ connectors: true });
  const store = venueChowdeck({ db: world.db, key: TEST_KEY });
  await store.saveKeys(
    world.mamas,
    {
      mode: 'test',
      merchantReference: 'mamas-osu',
      secretKey: 'chow_sk_test_1',
      webhookSecret: HOOK,
    },
    Date.parse('2026-11-16T11:00:00Z'),
  );
  const current = await store.read(world.mamas, '');
  await store.saveSettings(
    world.mamas,
    { ...current, enabled },
    Date.parse('2026-11-16T11:00:00Z'),
  );
  const menu = (await world.call('GET', '/venues/mamas-kitchen/menu')).json;
  const dish = menu.items[0];
  const event = (category: string, status: string, ref = 'CD-500') => ({
    category,
    description: 'x',
    payload: {
      reference: ref,
      status,
      created_at: '2026-11-16T11:59:00.000Z',
      currency: 'GHS',
      customer: { first_name: 'Kofi', last_name: 'M', phone: '0241234567', email: 'k@example.com' },
      customer_address: { pretty_name: '12 Oxford St, Osu', country: 'GH' },
      items: [
        {
          name: dish.name.en,
          reference: dish.id,
          type: 'item',
          quantity: 2,
          price_per_quantity: 4_000,
        },
      ],
      vendor_information: { reference: 'mamas-osu' },
    },
  });
  const send = async (body: unknown, secret = HOOK) => {
    const raw = JSON.stringify(body);
    const signature = createHmac('sha256', secret).update(raw).digest('hex');
    const res = await world.app.request('/v1/webhooks/chowdeck', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-chowdeck-signature': signature },
      body: raw,
    });
    return res.status;
  };
  const chowdeckOrders = () =>
    world.db.select().from(schema.orders).where(eq(schema.orders.channel, 'chowdeck'));
  return { ...world, dish, event, send, chowdeckOrders };
}

test('a signed new order becomes one paid delivery order; a retry of it changes nothing', async () => {
  const { send, event, chowdeckOrders, call, logs } = await setUp();
  assert.equal(await send(event('ORDER_CREATED', 'received')), 200);
  assert.equal(await send(event('ORDER_CREATED', 'received')), 200);
  const rows = await chowdeckOrders();
  assert.equal(rows.length, 1);
  const order = (await call('GET', `/owner/orders/${rows[0]!.id}`, undefined, owner)).json;
  assert.equal(order.channel, 'chowdeck');
  assert.equal(order.externalRef, 'CD-500');
  assert.equal(order.status, 'received');
  assert.equal(order.paymentStatus, 'paid');
  assert.equal(order.paymentMethod, 'chowdeck');
  assert.equal(order.totalPesewas, 8_000);
  assert.deepEqual(order.contact, { name: 'Kofi M', phone: '+233241234567' });
  assert.equal(order.acceptBy, '2026-11-16T12:09:00.000Z');
  // Nothing personal in the logs.
  assert.doesNotMatch(JSON.stringify(logs), /0241234567|\+233241234567|Kofi|Oxford/);
});

test('a forged signature is refused and saves nothing', async () => {
  const { send, event, chowdeckOrders } = await setUp();
  assert.equal(await send(event('ORDER_CREATED', 'received'), 'not_the_secret'), 401);
  assert.equal((await chowdeckOrders()).length, 0);
});

test("a store we don't know is answered 200 and ignored, so Chowdeck stops retrying", async () => {
  const { send, event, chowdeckOrders } = await setUp();
  const other = event('ORDER_CREATED', 'received');
  other.payload.vendor_information.reference = 'someone-else';
  assert.equal(await send(other), 200);
  assert.equal((await chowdeckOrders()).length, 0);
});

test('with Chowdeck switched off for the venue, orders are not taken in', async () => {
  const { send, event, chowdeckOrders } = await setUp({ enabled: false });
  assert.equal(await send(event('ORDER_CREATED', 'received')), 200);
  assert.equal((await chowdeckOrders()).length, 0);
});

test('the rider picking it up marks it served; Chowdeck rejecting another cancels it', async () => {
  const { send, event, chowdeckOrders, db } = await setUp();
  await send(event('ORDER_CREATED', 'received', 'CD-1'));
  await send(event('ORDER_CREATED', 'received', 'CD-2'));
  await send(event('ORDER_PICKED_UP', 'picked', 'CD-1'));
  await send(event('ORDER_UPDATED', 'rejected', 'CD-2'));
  const byRef = Object.fromEntries((await chowdeckOrders()).map((o) => [o.externalRef, o.status]));
  assert.deepEqual(byRef, { 'CD-1': 'served', 'CD-2': 'cancelled' });
  // Chowdeck told us; we don't tell it back.
  assert.equal((await db.select().from(schema.connectorJobs)).length, 0);
});

test('a signed ORDER_CREATED we cannot read alerts monitoring without leaking customer details', async () => {
  const { send, event, reported } = await setUp();
  const broken = event('ORDER_CREATED', 'received', 'CD-BROKEN');
  broken.payload.items = [];
  assert.equal(await send(broken), 200);
  assert.equal(reported.length, 1);
  assert.doesNotMatch(reported[0]!.message, /0241234567|Kofi|Oxford/);
});
