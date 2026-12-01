import { test } from 'node:test';
import assert from 'node:assert/strict';
import { asc } from 'drizzle-orm';
import * as schema from '../db/schema.ts';
import { expectContract } from '../contract/contract.ts';
import { as, OWNER, ownerSetup } from '../routes/ownerTestSetup.ts';

const owner = as('user_owner', OWNER);

// Every order moves through one path: the status change and the jobs it needs save together.
async function setUp() {
  const world = await ownerSetup();
  const order = async (id: string, number: number, outside?: { ref: string }) =>
    world.db.insert(schema.orders).values({
      id,
      venueId: world.mamas,
      number,
      businessDay: '2026-11-16',
      status: 'received',
      subtotalPesewas: 6_500,
      totalPesewas: 6_500,
      ...(outside
        ? {
            channel: 'chowdeck' as const,
            source: 'delivery' as const,
            externalRef: outside.ref,
            acceptBy: new Date('2026-11-16T12:08:00Z'),
            paymentMethod: 'chowdeck',
          }
        : {}),
    });
  await order('ord_cd', 900, { ref: 'CD-77' });
  await order('ord_cd2', 901, { ref: 'CD-78' });
  await order('ord_table', 902);
  const move = (id: string, status: string, cancelReason?: string) =>
    world.call('PUT', `/owner/orders/${id}/status`, { status, cancelReason }, owner);
  const jobs = async () =>
    (
      await world.db
        .select()
        .from(schema.connectorJobs)
        .orderBy(asc(schema.connectorJobs.createdAt))
    ).map((row) => row.job);
  return { ...world, move, jobs };
}

test('a Chowdeck order shows its channel, reference and accept-by time', async () => {
  const { call, move } = await setUp();
  const read = await call('GET', '/owner/orders/ord_cd', undefined, owner);
  expectContract('ownerGetOrder', 200, read.json);
  assert.equal(read.json.channel, 'chowdeck');
  assert.equal(read.json.externalRef, 'CD-77');
  assert.equal(read.json.acceptBy, '2026-11-16T12:08:00.000Z');
  const moved = await move('ord_cd', 'accepted');
  expectContract('ownerSetOrderStatus', 200, moved.json);
});

test('accepting, then marking ready a Chowdeck order queues accept, then ready', async () => {
  const { move, jobs, tick } = await setUp();
  assert.equal((await move('ord_cd', 'accepted')).status, 200);
  tick(1_000);
  assert.equal((await move('ord_cd', 'preparing')).status, 200);
  tick(1_000);
  assert.equal((await move('ord_cd', 'ready')).status, 200);
  assert.deepEqual(await jobs(), [
    { kind: 'accept', ref: 'CD-77', prepMinutes: 15 },
    { kind: 'ready', ref: 'CD-77' },
  ]);
});

test('rejecting a Chowdeck order queues a reject with the reason', async () => {
  const { move, jobs } = await setUp();
  assert.equal((await move('ord_cd2', 'cancelled', 'Out of tilapia')).status, 200);
  assert.deepEqual(await jobs(), [{ kind: 'reject', ref: 'CD-78', reason: 'Out of tilapia' }]);
});

test('a table order takes the same path and queues nothing', async () => {
  const { move, jobs } = await setUp();
  assert.equal((await move('ord_table', 'accepted')).status, 200);
  assert.equal((await move('ord_table', 'cancelled')).status, 200);
  assert.deepEqual(await jobs(), []);
});

test('a refused move queues nothing', async () => {
  const { move, jobs } = await setUp();
  assert.equal((await move('ord_cd', 'served')).status, 409);
  assert.deepEqual(await jobs(), []);
});
