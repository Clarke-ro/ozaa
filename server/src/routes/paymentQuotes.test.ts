import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { setup } from './paymentsTestSetup.ts';

// One bill quote starts one live payment, and a quote made before someone else paid part of the
// bill can't be charged: otherwise a guest could pay twice and the order would quietly absorb it.

test('one quote starts one payment: a second key on the same quote is refused', async () => {
  const { call, fake, tableBill, momo } = await setup();
  const { auth, quote } = await tableBill();
  const first = await call('POST', '/payments', momo(quote.quoteId), { ...auth, 'Idempotency-Key': 'k1' });
  assert.equal(first.status, 201);
  const second = await call('POST', '/payments', momo(quote.quoteId), { ...auth, 'Idempotency-Key': 'k2' });
  assert.equal(second.status, 409);
  assert.equal(second.json.code, 'quote_expired');
  assert.match(second.json.detail, /refresh/i);
  assert.equal(fake.used.length, 1, 'Paystack was asked once');
  // The first key still gets its payment back.
  const repeat = await call('POST', '/payments', momo(quote.quoteId), { ...auth, 'Idempotency-Key': 'k1' });
  assert.equal(repeat.json.reference, first.json.reference);
});

test('after a payment on a quote fails, the guest may try again on the same quote', async () => {
  const { call, service, tableBill, momo } = await setup();
  const { auth, quote } = await tableBill();
  const first = await call('POST', '/payments', momo(quote.quoteId), { ...auth, 'Idempotency-Key': 'k1' });
  await service.fromWebhook(first.json.reference, {
    status: 'failed',
    amount: first.json.amountPesewas,
    currency: 'GHS',
    gateway_response: 'Declined',
  });
  const retry = await call('POST', '/payments', momo(quote.quoteId), { ...auth, 'Idempotency-Key': 'k2' });
  assert.equal(retry.status, 201);
  assert.notEqual(retry.json.reference, first.json.reference);
});

test('a quote made before another share was paid is refused, so nobody pays twice', async () => {
  const { call, fake, tableBill } = await setup();
  const { auth, order } = await tableBill();
  // Two guests split the bill in two, each taking a quote while nothing is paid yet.
  const split = { mode: 'equal', parts: 2, tip: { percent: 0 } };
  const mine = (await call('POST', `/orders/${order.id}/bill`, split, auth)).json;
  const theirs = (await call('POST', `/orders/${order.id}/bill`, split, auth)).json;
  const paid = await call('POST', '/payments', { quoteId: theirs.quoteId, method: 'card' }, { ...auth, 'Idempotency-Key': randomUUID() });
  fake.succeed();
  assert.equal((await call('POST', `/payments/${paid.json.reference}/verify`, undefined, auth)).json.status, 'succeeded');

  // My quote was made before their share landed: refresh the bill first.
  const stale = await call('POST', '/payments', { quoteId: mine.quoteId, method: 'card' }, { ...auth, 'Idempotency-Key': randomUUID() });
  assert.equal(stale.status, 409);
  assert.equal(stale.json.code, 'quote_expired');
  assert.match(stale.json.detail, /refresh/i);

  // A fresh quote works.
  const fresh = (await call('POST', `/orders/${order.id}/bill`, { mode: 'whole', tip: { percent: 0 } }, auth)).json;
  const ok = await call('POST', '/payments', { quoteId: fresh.quoteId, method: 'card' }, { ...auth, 'Idempotency-Key': randomUUID() });
  assert.equal(ok.status, 201);
});
