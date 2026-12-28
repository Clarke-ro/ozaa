import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { expectContract } from '../contract/contract.ts';
import { as, KITCHEN, OWNER, ownerSetup } from './ownerTestSetup.ts';
import { scanOf } from './testHelpers.ts';

const owner = as('user_owner', OWNER);
const kitchen = as('user_kitchen', KITCHEN);

async function openStream(
  app: Awaited<ReturnType<typeof ownerSetup>>['app'],
  venueId: string,
  headers: Record<string, string>,
) {
  const controller = new AbortController();
  const res = await app.request(`/v1/owner/venues/${venueId}/events`, {
    headers: { Accept: 'text/event-stream', ...headers },
    signal: controller.signal,
  });
  const reader = res.body?.getReader() ?? null;
  const decoder = new TextDecoder();
  let buffer = '';

  const nextFrame = async (): Promise<string> => {
    while (!buffer.includes('\n\n')) {
      if (!reader) throw new Error('Stream has no body');
      const { done, value } = await reader.read();
      if (done) throw new Error('Stream closed before frame arrived');
      buffer += decoder.decode(value, { stream: true });
    }
    const idx = buffer.indexOf('\n\n');
    const frame = buffer.slice(0, idx);
    buffer = buffer.slice(idx + 2);
    return frame;
  };

  const nextEvent = async () => {
    for (;;) {
      const frame = await nextFrame();
      if (frame.startsWith(':')) continue;
      if (frame.startsWith('data: ')) {
        return JSON.parse(frame.slice('data: '.length)) as { kind: string; at: string };
      }
    }
  };

  const close = async () => {
    controller.abort();
    await reader?.cancel();
  };

  return {
    status: res.status,
    contentType: res.headers.get('content-type') ?? '',
    nextEvent,
    close,
  };
}

test('SSE stream sends ready at once and nudges orders and activity on guest actions', async () => {
  const { app, call, mamas, db } = await ownerSetup();
  const ownerStream = await openStream(app, mamas, owner);
  const kitchenStream = await openStream(app, mamas, kitchen);

  try {
    assert.equal(ownerStream.status, 200);
    assert.match(ownerStream.contentType, /text\/event-stream/);

    const ready = await ownerStream.nextEvent();
    expectContract('ownerWatchVenue', 200, ready);
    assert.equal(ready.kind, 'ready');
    assert.equal((await kitchenStream.nextEvent()).kind, 'ready');

    // Guest scans a table and places an order: both owner and kitchen see orders + activity.
    const guestToken = (
      await call('POST', '/guest-sessions', await scanOf(db, 'mamas-kitchen', '4'))
    ).json.guestToken;
    const guest = { Authorization: `Bearer ${guestToken}` };
    const dish = (await call('GET', '/venues/mamas-kitchen/menu')).json.items[0];
    const order = await call(
      'POST',
      '/orders',
      { clientOrderId: randomUUID(), lines: [{ menuItemId: dish.id, quantity: 1 }] },
      guest,
    );
    assert.equal(order.status, 201);

    const ownerOrderEvs = [
      (await ownerStream.nextEvent()).kind,
      (await ownerStream.nextEvent()).kind,
    ].sort();
    assert.deepEqual(ownerOrderEvs, ['activity', 'orders']);

    const kitchenOrderEvs = [
      (await kitchenStream.nextEvent()).kind,
      (await kitchenStream.nextEvent()).kind,
    ].sort();
    assert.deepEqual(kitchenOrderEvs, ['activity', 'orders']);

    // Guest leaves a review for that order: activity event fires.
    const review = await call('POST', '/reviews', { stars: 5, orderId: order.json.id }, guest);
    assert.equal(review.status, 201);
    assert.equal((await ownerStream.nextEvent()).kind, 'activity');
  } finally {
    await ownerStream.close();
    await kitchenStream.close();
  }
});

test('SSE stream rejects unauthenticated requests with 401', async () => {
  const { app, mamas } = await ownerSetup();
  const res = await app.request(`/v1/owner/venues/${mamas}/events`);
  assert.equal(res.status, 401);
});

test('parallel first sign-in requests all link cleanly without racing into 403', async () => {
  const { call, mamas } = await ownerSetup();
  const replies = await Promise.all([
    call('GET', '/me', undefined, owner),
    call('GET', `/owner/venues/${mamas}/dashboard`, undefined, owner),
    call('GET', `/owner/venues/${mamas}/orders`, undefined, owner),
    call('GET', `/owner/venues/${mamas}/floor`, undefined, owner),
  ]);
  for (const r of replies) {
    assert.equal(r.status, 200);
  }
});
