import { test } from 'node:test';
import assert from 'node:assert/strict';
import { asc } from 'drizzle-orm';
import * as schema from '../../db/schema.ts';
import { TEST_KEY } from '../../routes/testHelpers.ts';
import { venueChowdeck } from '../../venues/venueChowdeck.ts';
import { ownerSetup } from '../../routes/ownerTestSetup.ts';
import { enqueueJobs, runDueJobs } from '../outbox.ts';
import { chowdeckApi } from './client.ts';
import { chowdeckConnector } from './connector.ts';

type Call = { method: string; url: string; auth: string | null; body: unknown };

// A fake Chowdeck: records each call and answers 200, or the status the test sets.
function fakeChowdeck() {
  const calls: Call[] = [];
  let status = 200;
  const fetch = (async (url: string | URL | Request, init?: RequestInit) => {
    calls.push({
      method: init?.method ?? 'GET',
      url: String(url),
      auth: new Headers(init?.headers).get('Authorization'),
      body: init?.body ? JSON.parse(String(init.body)) : null,
    });
    return new Response(
      JSON.stringify({ status: status < 300 ? 'success' : 'failed', message: 'x' }),
      {
        status,
      },
    );
  }) as typeof globalThis.fetch;
  return { calls, fetch, answer: (next: number) => (status = next) };
}

async function setUp() {
  const world = await ownerSetup();
  const store = venueChowdeck({ db: world.db, key: TEST_KEY });
  await store.saveKeys(
    world.mamas,
    {
      mode: 'test',
      merchantReference: 'mamas-osu',
      secretKey: 'chow_sk_test_123',
      webhookSecret: 'hook',
    },
    Date.parse('2026-11-16T11:00:00Z'),
  );
  const current = await store.read(world.mamas, '');
  await store.saveSettings(
    world.mamas,
    { ...current, enabled: true },
    Date.parse('2026-11-16T11:00:00Z'),
  );
  const chowdeck = fakeChowdeck();
  const now = () => Date.parse('2026-11-16T12:00:00Z');
  const connector = chowdeckConnector({
    db: world.db,
    store,
    api: chowdeckApi({ fetch: chowdeck.fetch }),
    now,
  });
  const run = async (job: Parameters<typeof enqueueJobs>[1]['jobs'][number]) => {
    await enqueueJobs(world.db, {
      venueId: world.mamas,
      channel: 'chowdeck',
      jobs: [job],
      now: now(),
    });
    return runDueJobs({ db: world.db, connectors: { chowdeck: connector }, now: now() });
  };
  return { ...world, store, chowdeck, run };
}

test('publish sends the whole menu to bulk-upload with the venue key, then marks it synced', async () => {
  const { chowdeck, run, store, mamas, call } = await setUp();
  assert.deepEqual(await run({ kind: 'publish_menu' }), { sent: 1, retrying: 0, failed: 0 });
  const [sent] = chowdeck.calls;
  assert.equal(sent!.method, 'POST');
  assert.equal(sent!.url, 'https://api.chowdeck.com/merchant/mamas-osu/menu/bulk-upload');
  assert.equal(sent!.auth, 'Bearer chow_sk_test_123');
  const items = (sent!.body as { items: { reference: string; price: number }[] }).items;
  assert.ok(items.length > 0);
  const state = await store.read(mamas, '');
  assert.equal(state.sync.state, 'synced');
  const menu = (await call('GET', '/venues/mamas-kitchen/menu')).json;
  assert.equal(state.sync.menuUpdatedAt, menu.updatedAt);
});

test('a refused publish marks the channel failed, then retries', async () => {
  const { chowdeck, run, store, mamas, db } = await setUp();
  chowdeck.answer(500);
  assert.deepEqual(await run({ kind: 'publish_menu' }), { sent: 0, retrying: 1, failed: 0 });
  const state = await store.read(mamas, '');
  assert.equal(state.sync.state, 'failed');
  assert.equal(state.sync.problems[0]?.code, 'rejected');
  const [job] = await db.select().from(schema.connectorJobs);
  // The status code says why (404 no such order, 409 wrong state…); the reply body is never kept.
  assert.equal(job!.lastError, 'ChowdeckError 500');
});

test("accept, ready and reject call Chowdeck's order endpoints with what it needs", async () => {
  const { chowdeck, run } = await setUp();
  await run({ kind: 'accept', ref: 'CD-1', prepMinutes: 20 });
  await run({ kind: 'ready', ref: 'CD-1' });
  await run({ kind: 'reject', ref: 'CD-2', reason: 'Out of tilapia' });
  assert.deepEqual(
    chowdeck.calls.map((c) => [
      c.method,
      c.url.replace('https://api.chowdeck.com/merchant/mamas-osu', ''),
      c.body,
    ]),
    [
      ['PUT', '/order/CD-1/accept', { preparation_duration: 20 }],
      ['PUT', '/order/CD-1/ready', null],
      ['PUT', '/order/CD-2/reject', { reason: 'Out of tilapia' }],
    ],
  );
});

test('a venue that disconnected Chowdeck sends nothing; the job retries and fails in time', async () => {
  const { chowdeck, run, store, mamas, db } = await setUp();
  await store.removeKeys(mamas, Date.parse('2026-11-16T11:30:00Z'));
  assert.deepEqual(await run({ kind: 'accept', ref: 'CD-1', prepMinutes: 15 }), {
    sent: 0,
    retrying: 1,
    failed: 0,
  });
  assert.equal(chowdeck.calls.length, 0);
  const [job] = await db
    .select()
    .from(schema.connectorJobs)
    .orderBy(asc(schema.connectorJobs.createdAt));
  assert.equal(job!.lastError, 'ChowdeckNotConnected');
});
