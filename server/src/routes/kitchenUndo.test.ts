import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { expectContract } from '../contract/contract.ts';
import { as, KITCHEN, OWNER, ownerSetup, WAITER } from './ownerTestSetup.ts';
import { scanOf } from './testHelpers.ts';

const owner = as('user_owner', OWNER);
const kitchen = as('user_kitchen', KITCHEN);
const waiter = as('user_waiter', WAITER);

/** A guest's table order at Mama's Kitchen, moved by the owner to ready. */
async function readyOrder() {
  const setup = await ownerSetup();
  const { call } = setup;
  const session = await call(
    'POST',
    '/guest-sessions',
    await scanOf(setup.db, 'mamas-kitchen', '4'),
  );
  const guest = { Authorization: `Bearer ${session.json.guestToken}` };
  const dish = (await call('GET', '/venues/mamas-kitchen/menu')).json.items[0];
  const placed = await call(
    'POST',
    '/orders',
    { clientOrderId: randomUUID(), lines: [{ menuItemId: dish.id, quantity: 1 }] },
    guest,
  );
  const path = `/owner/orders/${placed.json.id}/status`;
  for (const status of ['accepted', 'preparing', 'ready']) {
    assert.equal((await call('PUT', path, { status }, owner)).status, 200);
  }
  return { ...setup, path };
}

test('undo: the kitchen sends a ready ticket back to cooking and readyAt is cleared', async () => {
  const { call, path } = await readyOrder();
  const undone = await call('PUT', path, { status: 'preparing' }, kitchen);
  expectContract('ownerSetOrderStatus', 200, undone.json);
  assert.equal(undone.json.status, 'preparing');
  assert.equal(undone.json.readyAt, null);
  // Marked ready again, it gets a fresh readyAt.
  const again = await call('PUT', path, { status: 'ready' }, kitchen);
  assert.equal(again.json.status, 'ready');
  assert.ok(again.json.readyAt);
});

test('undo: waiters can not, and a served order can not go back', async () => {
  const { call, path } = await readyOrder();
  assert.equal((await call('PUT', path, { status: 'preparing' }, waiter)).status, 409);
  assert.equal((await call('PUT', path, { status: 'served' }, waiter)).status, 200);
  assert.equal((await call('PUT', path, { status: 'preparing' }, owner)).status, 409);
});
