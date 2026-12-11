import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { expectContract } from '../contract/contract.ts';
import { as, OWNER, ownerSetup, WAITER } from './ownerTestSetup.ts';
import { scanOf } from './testHelpers.ts';

const owner = as('user_owner', OWNER);
const waiter = as('user_waiter', WAITER);

/** A guest at a table (or on the menu link, with no table) at a sample venue. */
async function guestAt(
  { call, db }: Pick<Awaited<ReturnType<typeof ownerSetup>>, 'call' | 'db'>,
  slug: string,
  tableCode?: string,
) {
  const session = await call(
    'POST',
    '/guest-sessions',
    tableCode ? await scanOf(db, slug, tableCode) : { venueSlug: slug },
  );
  const guest = { Authorization: `Bearer ${session.json.guestToken}` };
  const dish = (await call('GET', `/venues/${slug}/menu`)).json.items[0];
  return (extra: object = {}) =>
    call(
      'POST',
      '/orders',
      { clientOrderId: randomUUID(), lines: [{ menuItemId: dish.id, quantity: 1 }], ...extra },
      guest,
    );
}

test('the setting is off until the owner turns it on; waiters can not change it', async () => {
  const { call, mamas, db } = await ownerSetup();
  const path = `/owner/venues/${mamas}`;
  assert.equal((await call('GET', path, undefined, owner)).json.tableOrdersToKitchen, false);
  assert.equal((await call('PATCH', path, { tableOrdersToKitchen: true }, waiter)).status, 403);
  const saved = await call('PATCH', path, { tableOrdersToKitchen: true }, owner);
  expectContract('ownerUpdateVenue', 200, saved.json);
  assert.equal(saved.json.tableOrdersToKitchen, true);
  assert.equal((await call('GET', path, undefined, owner)).json.tableOrdersToKitchen, true);
  // Guests never see it.
  assert.equal((await call('GET', '/venues/mamas-kitchen')).json.tableOrdersToKitchen, undefined);
});

test('off: a table order is New until someone at the counter accepts it', async () => {
  const { call, db } = await ownerSetup();
  const order = await (await guestAt({ call, db }, 'mamas-kitchen', '4'))();
  assert.equal(order.status, 201);
  assert.equal(order.json.status, 'received');
});

test('on: a table order goes straight to the kitchen; staff and menu-link orders still start as New', async () => {
  const { call, mamas, db } = await ownerSetup();
  await call('PATCH', `/owner/venues/${mamas}`, { tableOrdersToKitchen: true }, owner);
  const table = await (await guestAt({ call, db }, 'mamas-kitchen', '4'))();
  expectContract('createOrder', 201, table.json);
  assert.equal(table.json.status, 'accepted');

  const dish = (await call('GET', '/venues/mamas-kitchen/menu')).json.items[0];
  const typed = await call(
    'POST',
    `/owner/venues/${mamas}/orders`,
    { clientOrderId: randomUUID(), tableCode: '5', lines: [{ menuItemId: dish.id, quantity: 1 }] },
    waiter,
  );
  assert.equal(typed.json.status, 'received');

  const bean = (await call('GET', '/venues/bean-there')).json.id;
  await call('PATCH', `/owner/venues/${bean}`, { tableOrdersToKitchen: true }, owner);
  const pickup = await (
    await guestAt({ call, db }, 'bean-there')
  )({
    fulfilment: { type: 'pickup', contact: { name: 'Ama', phone: '+233241234567' } },
  });
  assert.equal(pickup.status, 201);
  assert.equal(pickup.json.status, 'received');
});
