import { test } from 'node:test';
import assert from 'node:assert/strict';
import { eq } from 'drizzle-orm';
import { testDb } from '../db/testDb.ts';
import * as schema from '../db/schema.ts';
import { recordEvent } from './inbox.ts';
import type { ConnectorJob } from './jobs.ts';
import { MAX_ATTEMPTS } from './jobs.ts';
import { enqueueJobs, runDueJobs, type Connector } from './outbox.ts';

const NOW = Date.parse('2026-11-16T12:00:00Z');

async function setUp() {
  const db = await testDb();
  await db.insert(schema.businesses).values({ id: 'bus_1', name: 'Mama' });
  for (const id of ['ven_1', 'ven_2']) {
    await db
      .insert(schema.venues)
      .values({ id, businessId: 'bus_1', slug: id.replace('_', '-'), name: id, profile: {} });
  }
  const sent: { venueId: string; job: ConnectorJob }[] = [];
  let down = false;
  const chowdeck: Connector = {
    channel: 'chowdeck',
    async send(venueId, job) {
      if (down) throw Object.assign(new Error('Chowdeck said 503'), { name: 'ChowdeckError' });
      sent.push({ venueId, job });
    },
  };
  return {
    db,
    sent,
    connectors: { chowdeck },
    goDown: (yes: boolean) => {
      down = yes;
    },
  };
}

const accept: ConnectorJob = { kind: 'accept', ref: 'CD-1', prepMinutes: 15 };
const ready: ConnectorJob = { kind: 'ready', ref: 'CD-1' };

test('a queued job is sent once, then marked done', async () => {
  const { db, sent, connectors } = await setUp();
  await enqueueJobs(db, { venueId: 'ven_1', channel: 'chowdeck', jobs: [accept], now: NOW });
  assert.deepEqual(await runDueJobs({ db, connectors, now: NOW }), {
    sent: 1,
    retrying: 0,
    failed: 0,
  });
  assert.deepEqual(sent, [{ venueId: 'ven_1', job: accept }]);
  assert.deepEqual(await runDueJobs({ db, connectors, now: NOW + 60_000 }), {
    sent: 0,
    retrying: 0,
    failed: 0,
  });
});

test('a failed send waits and tries again; the error kind is kept, not the message', async () => {
  const { db, sent, connectors, goDown } = await setUp();
  await enqueueJobs(db, { venueId: 'ven_1', channel: 'chowdeck', jobs: [accept], now: NOW });
  goDown(true);
  assert.deepEqual(await runDueJobs({ db, connectors, now: NOW }), {
    sent: 0,
    retrying: 1,
    failed: 0,
  });
  const [row] = await db.select().from(schema.connectorJobs);
  assert.equal(row!.attempts, 1);
  assert.equal(row!.lastError, 'ChowdeckError');
  assert.equal(row!.nextTryAt.getTime(), NOW + 30_000);

  goDown(false);
  // Not due yet.
  assert.equal((await runDueJobs({ db, connectors, now: NOW + 10_000 })).sent, 0);
  assert.equal((await runDueJobs({ db, connectors, now: NOW + 30_000 })).sent, 1);
  assert.equal(sent.length, 1);
});

test('newer jobs for the same venue wait behind an older one, so ready never beats accept', async () => {
  const { db, sent, connectors, goDown } = await setUp();
  await enqueueJobs(db, { venueId: 'ven_1', channel: 'chowdeck', jobs: [accept], now: NOW });
  await enqueueJobs(db, { venueId: 'ven_1', channel: 'chowdeck', jobs: [ready], now: NOW + 1 });
  goDown(true);
  await runDueJobs({ db, connectors, now: NOW + 5 });
  goDown(false);
  await enqueueJobs(db, { venueId: 'ven_2', channel: 'chowdeck', jobs: [accept], now: NOW + 6 });
  // ven_1's accept is still waiting to retry, so its ready waits too; ven_2 is not held up.
  assert.deepEqual(await runDueJobs({ db, connectors, now: NOW + 10 }), {
    sent: 1,
    retrying: 0,
    failed: 0,
  });
  assert.deepEqual(
    sent.map((s) => s.venueId),
    ['ven_2'],
  );
  await runDueJobs({ db, connectors, now: NOW + 60_000 });
  assert.deepEqual(
    sent.map((s) => `${s.venueId}:${s.job.kind}`),
    ['ven_2:accept', 'ven_1:accept', 'ven_1:ready'],
  );
});

// The line is one order (or the menu), not the whole venue: one stuck order held every other
// order and the menu behind it in the 2 Dec sandbox test.
test('a stuck order holds only its own later jobs, not other orders or the menu', async () => {
  const { db, sent, connectors, goDown } = await setUp();
  await enqueueJobs(db, { venueId: 'ven_1', channel: 'chowdeck', jobs: [accept], now: NOW });
  goDown(true);
  await runDueJobs({ db, connectors, now: NOW + 5 });
  goDown(false);
  const other: ConnectorJob = { kind: 'accept', ref: 'CD-2', prepMinutes: 15 };
  await enqueueJobs(db, { venueId: 'ven_1', channel: 'chowdeck', jobs: [ready], now: NOW + 6 });
  await enqueueJobs(db, { venueId: 'ven_1', channel: 'chowdeck', jobs: [other], now: NOW + 7 });
  await enqueueJobs(db, {
    venueId: 'ven_1',
    channel: 'chowdeck',
    jobs: [{ kind: 'publish_menu' }],
    now: NOW + 8,
  });
  await runDueJobs({ db, connectors, now: NOW + 10 });
  // CD-1's ready waits for its accept; CD-2 and the menu go.
  assert.deepEqual(
    sent.map((s) => ('ref' in s.job ? `${s.job.kind}:${s.job.ref}` : s.job.kind)),
    ['accept:CD-2', 'publish_menu'],
  );
});

test(`after ${MAX_ATTEMPTS} failed tries a job is marked failed and left alone`, async () => {
  const { db, connectors, goDown } = await setUp();
  await enqueueJobs(db, { venueId: 'ven_1', channel: 'chowdeck', jobs: [accept], now: NOW });
  goDown(true);
  let now = NOW;
  let last = { sent: 0, retrying: 0, failed: 0 };
  for (let i = 0; i < MAX_ATTEMPTS; i += 1) {
    last = await runDueJobs({ db, connectors, now });
    now += 2 * 60 * 60_000;
  }
  assert.deepEqual(last, { sent: 0, retrying: 0, failed: 1 });
  const [row] = await db.select().from(schema.connectorJobs);
  assert.ok(row!.failedAt);
  goDown(false);
  assert.equal((await runDueJobs({ db, connectors, now })).sent, 0);
});

test('jobs for a channel with no connector yet stay queued', async () => {
  const { db } = await setUp();
  await enqueueJobs(db, { venueId: 'ven_1', channel: 'chowdeck', jobs: [accept], now: NOW });
  assert.deepEqual(await runDueJobs({ db, connectors: {}, now: NOW }), {
    sent: 0,
    retrying: 0,
    failed: 0,
  });
  const [row] = await db
    .select()
    .from(schema.connectorJobs)
    .where(eq(schema.connectorJobs.venueId, 'ven_1'));
  assert.equal(row!.attempts, 0);
});

test('inbox: the same event twice is new only the first time', async () => {
  const { db } = await setUp();
  const event = {
    venueId: 'ven_1',
    channel: 'chowdeck' as const,
    key: 'CD-1:ORDER_CREATED',
    now: NOW,
  };
  assert.equal(await recordEvent(db, event), true);
  assert.equal(await recordEvent(db, { ...event, now: NOW + 5_000 }), false);
  assert.equal(await recordEvent(db, { ...event, key: 'CD-1:ORDER_COMPLETE' }), true);
});

test('many backed-off jobs never starve a newly due job behind them', async () => {
  const { db, sent, connectors, goDown } = await setUp();
  goDown(true);
  // Queue 55 failing orders (> ROUND=50) and back them all off.
  for (let i = 0; i < 55; i += 1) {
    await enqueueJobs(db, {
      venueId: 'ven_1',
      channel: 'chowdeck',
      jobs: [{ kind: 'accept', ref: `CD-STUCK-${i}`, prepMinutes: 15 }],
      now: NOW + i,
    });
  }
  await runDueJobs({ db, connectors, now: NOW + 100 });
  await runDueJobs({ db, connectors, now: NOW + 100 });

  // Now Chowdeck is healthy and a brand-new order arrives while those 55 wait to retry.
  goDown(false);
  await enqueueJobs(db, {
    venueId: 'ven_1',
    channel: 'chowdeck',
    jobs: [{ kind: 'accept', ref: 'CD-FRESH', prepMinutes: 15 }],
    now: NOW + 200,
  });
  const res = await runDueJobs({ db, connectors, now: NOW + 200 });
  assert.equal(res.sent, 1);
  assert.deepEqual(
    sent.map((s) => ('ref' in s.job ? s.job.ref : 'menu')),
    ['CD-FRESH'],
  );
});

test('two concurrent outbox runners never send the same job twice', async () => {
  const { db } = await setUp();
  const sent: string[] = [];
  const slow: Connector = {
    channel: 'chowdeck',
    async send(_venueId, job) {
      await new Promise((r) => setTimeout(r, 25));
      sent.push('ref' in job ? job.ref : 'menu');
    },
  };
  await enqueueJobs(db, { venueId: 'ven_1', channel: 'chowdeck', jobs: [accept], now: NOW });
  const [a, b] = await Promise.all([
    runDueJobs({ db, connectors: { chowdeck: slow }, now: NOW }),
    runDueJobs({ db, connectors: { chowdeck: slow }, now: NOW }),
  ]);
  assert.equal(a.sent + b.sent, 1);
  assert.deepEqual(sent, ['CD-1']);
});
