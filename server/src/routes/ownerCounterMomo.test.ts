import { randomUUID } from 'node:crypto';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { expectContract } from '../contract/contract.ts';
import { as, KITCHEN, OWNER, ownerSetup, WAITER } from './ownerTestSetup.ts';

test('POST /owner/orders/:orderId/momo-prompt starts a Paystack MoMo prompt and settles on verify', async () => {
  const { call, mamas, tick } = await ownerSetup();
  const owner = as('user_owner', OWNER);
  const waiter = as('user_waiter', WAITER);
  const kitchen = as('user_kitchen', KITCHEN);

  // Connect Mama's Kitchen sandbox Paystack keys first.
  const connect = await call(
    'PUT',
    `/owner/venues/${mamas}/payment-settings/paystack`,
    { mode: 'test', publicKey: 'pk_test_goodpublickey', secretKey: 'sk_test_goodkey12345' },
    owner,
  );
  assert.equal(connect.status, 200);

  // Pick a dish without required add-ons and create a counter order.
  const menu = await call('GET', '/venues/mamas-kitchen/menu');
  const dish = menu.json.items.find(
    (item: { available: boolean; modifierGroups?: { required?: boolean }[] }) =>
      item.available && !(item.modifierGroups ?? []).some((g) => g.required),
  );
  assert.ok(dish);

  const created = await call(
    'POST',
    `/owner/venues/${mamas}/orders`,
    {
      clientOrderId: randomUUID(),
      lines: [{ menuItemId: dish.id, quantity: 1, modifierOptionIds: [] }],
    },
    { ...waiter, 'Idempotency-Key': 'momo-order-1' },
  );
  assert.equal(created.status, 201);
  const orderId = created.json.id as string;
  const totalPesewas = created.json.totalPesewas as number;

  // Kitchen staff are refused with 403.
  assert.equal(
    (
      await call(
        'POST',
        `/owner/orders/${orderId}/momo-prompt`,
        { phone: '+233245551234', provider: 'mtn' },
        { ...kitchen, 'Idempotency-Key': 'momo-k1' },
      )
    ).status,
    403,
  );

  // Missing Idempotency-Key is refused with 400.
  assert.equal(
    (
      await call(
        'POST',
        `/owner/orders/${orderId}/momo-prompt`,
        { phone: '+233245551234', provider: 'mtn' },
        waiter,
      )
    ).status,
    400,
  );

  // Waiter sends MoMo prompt to customer phone.
  const started = await call(
    'POST',
    `/owner/orders/${orderId}/momo-prompt`,
    { phone: '+233245551234', provider: 'mtn' },
    { ...waiter, 'Idempotency-Key': 'momo-prompt-1' },
  );
  assert.equal(started.status, 201, JSON.stringify(started.json));
  expectContract('ownerStartCounterMomo', 201, started.json);
  assert.equal(started.json.method, 'momo');
  assert.equal(started.json.provider, 'mtn');
  assert.equal(started.json.amountPesewas, totalPesewas);
  assert.equal(started.json.status, 'pay_offline');
  const reference = started.json.reference as string;

  // Retrying with the same Idempotency-Key returns the original payment.
  const retry = await call(
    'POST',
    `/owner/orders/${orderId}/momo-prompt`,
    { phone: '+233245551234', provider: 'mtn' },
    { ...waiter, 'Idempotency-Key': 'momo-prompt-1' },
  );
  assert.equal(retry.status, 201);
  assert.equal(retry.json.reference, reference);

  // Advance past the 5s Paystack refresh interval; GET /owner/payments/:reference returns live status.
  tick(10_000);
  const checked = await call('GET', `/owner/payments/${reference}`, undefined, waiter);
  assert.equal(checked.status, 200);
  expectContract('ownerGetPayment', 200, checked.json);
  assert.equal(checked.json.reference, reference);
});
