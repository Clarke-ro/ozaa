import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { VenueEvent } from '../shared/types.ts';
import { createVenueEventHub, formatSseEvent, roleSeesEvent, SSE_PING } from './venueEvents.ts';

test('roleSeesEvent limits kitchen staff to orders and ready only', () => {
  assert.equal(roleSeesEvent('kitchen', 'ready'), true);
  assert.equal(roleSeesEvent('kitchen', 'orders'), true);
  assert.equal(roleSeesEvent('kitchen', 'waiterCalls'), false);
  assert.equal(roleSeesEvent('kitchen', 'notifications'), false);
  assert.equal(roleSeesEvent('owner', 'waiterCalls'), true);
  assert.equal(roleSeesEvent('waiter', 'notifications'), true);
  assert.equal(roleSeesEvent('staff_scanner', 'orders'), false);
});

test('hub delivers deduplicated nudges per venue, filters by role, and cleans up on unsubscribe', () => {
  const hub = createVenueEventHub(() => Date.parse('2026-12-10T10:00:00Z'));
  const ownerGot: VenueEvent[] = [];
  const kitchenGot: VenueEvent[] = [];
  const otherVenueGot: VenueEvent[] = [];

  const offOwner = hub.subscribe('ven_1', 'owner', (e) => ownerGot.push(e));
  const offKitchen = hub.subscribe('ven_1', 'kitchen', (e) => kitchenGot.push(e));
  const offOther = hub.subscribe('ven_2', 'owner', (e) => otherVenueGot.push(e));

  assert.equal(hub.listenerCount('ven_1'), 2);
  assert.equal(hub.listenerCount(), 3);

  hub.nudge('ven_1', ['orders', 'waiterCalls', 'orders', 'notifications']);
  assert.deepEqual(ownerGot, [
    { kind: 'orders', at: '2026-12-10T10:00:00.000Z' },
    { kind: 'waiterCalls', at: '2026-12-10T10:00:00.000Z' },
    { kind: 'notifications', at: '2026-12-10T10:00:00.000Z' },
  ]);
  assert.deepEqual(kitchenGot, [{ kind: 'orders', at: '2026-12-10T10:00:00.000Z' }]);
  assert.deepEqual(otherVenueGot, []);

  offOwner();
  offKitchen();
  offOther();
  assert.equal(hub.listenerCount('ven_1'), 0);
  assert.equal(hub.listenerCount(), 0);
});

test('formatSseEvent outputs standard SSE data frames and ping comment', () => {
  const frame = formatSseEvent({ kind: 'ready', at: '2026-12-10T10:00:00.000Z' });
  assert.equal(frame, 'data: {"kind":"ready","at":"2026-12-10T10:00:00.000Z"}\n\n');
  assert.equal(SSE_PING, ': ping\n\n');
});
