import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { VenueEvent } from '../shared/types.ts';
import { createVenueEventHub, formatSseEvent, roleSeesEvent, SSE_PING } from './venueEvents.ts';

test('roleSeesEvent grants room roles orders, activity and ready, and blocks staff_scanner', () => {
  assert.equal(roleSeesEvent('kitchen', 'ready'), true);
  assert.equal(roleSeesEvent('kitchen', 'orders'), true);
  assert.equal(roleSeesEvent('kitchen', 'activity'), true);
  assert.equal(roleSeesEvent('owner', 'activity'), true);
  assert.equal(roleSeesEvent('waiter', 'activity'), true);
  assert.equal(roleSeesEvent('viewer', 'activity'), true);
  assert.equal(roleSeesEvent('staff_scanner', 'orders'), false);
  assert.equal(roleSeesEvent('staff_scanner', 'activity'), false);
});

test('hub delivers deduplicated nudges per venue, filters by role, and cleans up on unsubscribe', () => {
  const hub = createVenueEventHub(() => Date.parse('2026-12-10T10:00:00Z'));
  const ownerGot: VenueEvent[] = [];
  const scannerGot: VenueEvent[] = [];
  const otherVenueGot: VenueEvent[] = [];

  const offOwner = hub.subscribe('ven_1', 'owner', (e) => ownerGot.push(e));
  const offScanner = hub.subscribe('ven_1', 'staff_scanner', (e) => scannerGot.push(e));
  const offOther = hub.subscribe('ven_2', 'owner', (e) => otherVenueGot.push(e));

  assert.equal(hub.listenerCount('ven_1'), 2);
  assert.equal(hub.listenerCount(), 3);

  hub.nudge('ven_1', ['orders', 'orders', 'activity']);
  assert.deepEqual(ownerGot, [
    { kind: 'orders', at: '2026-12-10T10:00:00.000Z' },
    { kind: 'activity', at: '2026-12-10T10:00:00.000Z' },
  ]);
  assert.deepEqual(scannerGot, []);
  assert.deepEqual(otherVenueGot, []);

  offOwner();
  offScanner();
  offOther();
  assert.equal(hub.listenerCount('ven_1'), 0);
  assert.equal(hub.listenerCount(), 0);
});

test('formatSseEvent outputs standard SSE data frames and ping comment', () => {
  const frame = formatSseEvent({ kind: 'ready', at: '2026-12-10T10:00:00.000Z' });
  assert.equal(frame, 'data: {"kind":"ready","at":"2026-12-10T10:00:00.000Z"}\n\n');
  assert.equal(SSE_PING, ': ping\n\n');
});
