import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { eq } from 'drizzle-orm';
import { connectorJobs } from '../db/schema.ts';
import { as, NOW, OWNER, ownerSetup } from '../routes/ownerTestSetup.ts';
import { TEST_KEY, scanOf } from '../routes/testHelpers.ts';
import { venueChowdeck } from '../venues/venueChowdeck.ts';
import { MENU_SYNC_DEBOUNCE_MS, queueChannelMenuSync } from './autoSync.ts';
import { createConnectorRegistry } from './registry.ts';

const owner = as('user_owner', OWNER);

async function enableChowdeck(world: Awaited<ReturnType<typeof ownerSetup>>, enabled = true) {
  const store = venueChowdeck({ db: world.db, key: TEST_KEY });
  await store.saveKeys(
    world.mamas,
    {
      mode: 'test',
      merchantReference: 'mamas-osu',
      secretKey: 'chow_sk_test_1',
      webhookSecret: 'whsec_test_1',
    },
    NOW,
  );
  const current = await store.read(world.mamas, '');
  await store.saveSettings(world.mamas, { ...current, enabled }, NOW);
}

test('createConnectorRegistry indexes adapters by channel and rejects duplicates', () => {
  const fake = { channel: 'chowdeck' as const, send: async () => undefined };
  const registry = createConnectorRegistry([fake]);
  assert.deepEqual(registry.channels(), ['chowdeck']);
  assert.equal(registry.get('chowdeck'), fake);
  assert.equal(registry.all().chowdeck, fake);
  assert.throws(() => createConnectorRegistry([fake, fake]), /Duplicate connector/);
});

test('queueChannelMenuSync skips disabled channels, coalesces edits, and pulls forward on sold-out', async () => {
  const world = await ownerSetup({ connectors: true });
  // Not connected -> nothing queued
  assert.deepEqual(await queueChannelMenuSync(world.db, world.mamas, NOW), []);

  // Connected but disabled -> nothing queued
  await enableChowdeck(world, false);
  assert.deepEqual(await queueChannelMenuSync(world.db, world.mamas, NOW), []);

  // Enabled -> queues one debounced publish_menu job
  await enableChowdeck(world, true);
  assert.deepEqual(await queueChannelMenuSync(world.db, world.mamas, NOW), ['chowdeck']);
  // Repeated rapid edits coalesce into the same pending job
  assert.deepEqual(await queueChannelMenuSync(world.db, world.mamas, NOW + 2_000), ['chowdeck']);

  const jobs1 = await world.db
    .select()
    .from(connectorJobs)
    .where(eq(connectorJobs.venueId, world.mamas));
  assert.equal(jobs1.length, 1);
  assert.deepEqual(jobs1[0]?.job, { kind: 'publish_menu' });
  assert.equal(jobs1[0]?.nextTryAt.getTime(), NOW + MENU_SYNC_DEBOUNCE_MS);

  // Urgent sold-out sync (debounceMs: 0) promotes the delayed job to run immediately
  await queueChannelMenuSync(world.db, world.mamas, NOW + 3_000, { debounceMs: 0 });
  const jobs2 = await world.db
    .select()
    .from(connectorJobs)
    .where(eq(connectorJobs.venueId, world.mamas));
  assert.equal(jobs2.length, 1);
  assert.equal(jobs2[0]?.nextTryAt.getTime(), NOW + 3_000);

  // Once the job completes, a later edit creates a new job
  await world.db
    .update(connectorJobs)
    .set({ doneAt: new Date(NOW + 4_000) })
    .where(eq(connectorJobs.id, jobs2[0]!.id));
  await queueChannelMenuSync(world.db, world.mamas, NOW + 5_000);
  const jobs3 = await world.db
    .select()
    .from(connectorJobs)
    .where(eq(connectorJobs.venueId, world.mamas));
  assert.equal(jobs3.length, 2);
});

test('menu edits, stock-out orders, and restocking cancellations auto-sync enabled channels', async () => {
  const world = await ownerSetup({ connectors: true });
  await enableChowdeck(world, true);
  const dish = (await world.call('GET', '/venues/mamas-kitchen/menu')).json.items[0];

  // 1. Staff edits dish stockCount to 1 -> debounced menu sync queued
  const patch = await world.call(
    'PATCH',
    `/owner/venues/${world.mamas}/menu/items/${dish.id}`,
    { stockCount: 1 },
    owner,
  );
  assert.equal(patch.status, 200);
  const afterEdit = await world.db
    .select()
    .from(connectorJobs)
    .where(eq(connectorJobs.venueId, world.mamas));
  assert.equal(afterEdit.length, 1);
  assert.equal(afterEdit[0]?.nextTryAt.getTime(), NOW + MENU_SYNC_DEBOUNCE_MS);

  // Mark that edit publish complete so we can observe the sold-out order trigger cleanly
  await world.db
    .update(connectorJobs)
    .set({ doneAt: new Date(NOW + 20_000) })
    .where(eq(connectorJobs.id, afterEdit[0]!.id));

  // 2. Guest orders the last plate -> dish sells out -> immediate publish_menu queued
  const token = (
    await world.call('POST', '/guest-sessions', await scanOf(world.db, 'mamas-kitchen', '1'))
  ).json.guestToken;
  const orderRes = await world.call(
    'POST',
    '/orders',
    { clientOrderId: randomUUID(), lines: [{ menuItemId: dish.id, quantity: 1 }] },
    { Authorization: `Bearer ${token}` },
  );
  assert.equal(orderRes.status, 201);
  const afterSoldOut = await world.db
    .select()
    .from(connectorJobs)
    .where(eq(connectorJobs.venueId, world.mamas));
  assert.equal(afterSoldOut.length, 2);
  const soldOutJob = afterSoldOut.find((j) => !j.doneAt);
  assert.equal(soldOutJob?.nextTryAt.getTime(), NOW, 'sold-out sync must run immediately');

  // Mark sold-out publish done, then cancel the order -> dish restocks -> immediate sync queued
  await world.db
    .update(connectorJobs)
    .set({ doneAt: new Date(NOW + 25_000) })
    .where(eq(connectorJobs.id, soldOutJob!.id));
  const cancelRes = await world.call(
    'PUT',
    `/owner/orders/${orderRes.json.id}/status`,
    { status: 'cancelled', cancelReason: 'Guest changed mind' },
    owner,
  );
  assert.equal(cancelRes.status, 200);
  const afterCancel = await world.db
    .select()
    .from(connectorJobs)
    .where(eq(connectorJobs.venueId, world.mamas));
  assert.equal(afterCancel.length, 3);
  assert.equal(
    afterCancel.filter((j) => !j.doneAt).length,
    1,
    'restocking a sold-out dish must queue a fresh channel sync',
  );
});
