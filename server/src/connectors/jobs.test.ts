import { test } from 'node:test';
import assert from 'node:assert/strict';
import { jobsForMove, MAX_ATTEMPTS, retryDelayMs } from './jobs.ts';

const chowdeck = { channel: 'chowdeck' as const, externalRef: 'CD-123', etaMinutes: 20 };

test('table and online orders tell no one outside: every move gives no jobs', () => {
  for (const channel of ['table', 'online'] as const) {
    for (const next of ['accepted', 'preparing', 'ready', 'served', 'cancelled'] as const) {
      assert.deepEqual(jobsForMove({ channel, externalRef: null, etaMinutes: 15 }, next), []);
    }
  }
});

test('a Chowdeck order: accept carries the wait, ready and reject carry the reference', () => {
  assert.deepEqual(jobsForMove(chowdeck, 'accepted'), [
    { kind: 'accept', ref: 'CD-123', prepMinutes: 20 },
  ]);
  assert.deepEqual(jobsForMove(chowdeck, 'ready'), [{ kind: 'ready', ref: 'CD-123' }]);
  assert.deepEqual(jobsForMove(chowdeck, 'cancelled', 'Out of tilapia'), [
    { kind: 'reject', ref: 'CD-123', reason: 'Out of tilapia' },
  ]);
});

test('a Chowdeck order with no wait set says 15 minutes, and a reject with no reason gives one', () => {
  const noWait = { ...chowdeck, etaMinutes: null };
  assert.deepEqual(jobsForMove(noWait, 'accepted'), [
    { kind: 'accept', ref: 'CD-123', prepMinutes: 15 },
  ]);
  assert.equal(
    (jobsForMove(chowdeck, 'cancelled', '  ')[0] as { reason: string }).reason,
    'The restaurant could not take this order.',
  );
});

test('local-only steps (preparing) and what Chowdeck moves itself (served) send nothing', () => {
  assert.deepEqual(jobsForMove(chowdeck, 'preparing'), []);
  assert.deepEqual(jobsForMove(chowdeck, 'served'), []);
});

test('a Chowdeck order without its reference sends nothing: there is nothing to name', () => {
  assert.deepEqual(jobsForMove({ ...chowdeck, externalRef: null }, 'accepted'), []);
});

test('retries wait 30 s, then twice as long each time, never more than an hour', () => {
  assert.equal(retryDelayMs(1), 30_000);
  assert.equal(retryDelayMs(2), 60_000);
  assert.equal(retryDelayMs(3), 120_000);
  assert.equal(retryDelayMs(20), 60 * 60_000);
  assert.ok(MAX_ATTEMPTS >= 5);
});
