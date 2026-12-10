import { createHmac, randomUUID } from 'node:crypto';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { expectContract } from '../contract/contract.ts';
import { as, KITCHEN, OWNER, ownerSetup, WAITER } from './ownerTestSetup.ts';

const SECRET = 'sk_test_goodkey12345';

function signWebhook(body: string, secret: string) {
  return createHmac('sha512', secret).update(body).digest('hex');
}

test('POST /owner/orders/:orderId/momo-prompt starts a Paystack MoMo prompt and marks the order paid on verify', async () => {
  let expectedAmount = 0;
  let verifySuccess = false;
  const { call, mamas, tick } = await ownerSetup({
    paystack: {
      verify: async () =>
        verifySuccess
          ? { status: 'success', amount: expectedAmount, currency: 'GHS' }
          : { status: 'ongoing', amount: 0, currency: 'GHS' },
    },
  });
  const owner = as('user_owner', OWNER);
  const waiter = as('user_waiter', WAITER);
  const kitchen = as('user_kitchen', KITCHEN);

  // Connect Mama's Kitchen sandbox Paystack keys first.
  const connect = await call(
    'PUT',
    `/owner/venues/${mamas}/payment-settings/paystack`,
    { mode: 'test', publicKey: 'pk_test_goodpublickey', secretKey: SECRET },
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
      tableCode: null,
      lines: [{ menuItemId: dish.id, quantity: 1, modifierOptionIds: [] }],
    },
    { ...waiter, 'Idempotency-Key': 'momo-order-1' },
  );
  assert.equal(created.status, 201);
  // Counter orders without fulfilment must register as in-venue counter orders, never online pickup.
  assert.equal(created.json.source, 'table');
  assert.equal(created.json.channel, 'table');
  assert.equal(created.json.tableCode, null);

  const orderId = created.json.id as string;
  const totalPesewas = created.json.totalPesewas as number;
  expectedAmount = totalPesewas;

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

  // Customer approves on their phone; polling GET /owner/payments/:reference verifies and marks the order PAID.
  verifySuccess = true;
  tick(10_000);
  const checked = await call('GET', `/owner/payments/${reference}`, undefined, waiter);
  assert.equal(checked.status, 200);
  expectContract('ownerGetPayment', 200, checked.json);
  assert.equal(checked.json.reference, reference);
  assert.equal(checked.json.status, 'succeeded');

  const settled = await call('GET', `/owner/orders/${orderId}`, undefined, waiter);
  assert.equal(settled.status, 200);
  assert.equal(settled.json.paymentStatus, 'paid');
  assert.equal(settled.json.paidPesewas, totalPesewas);
  assert.equal(settled.json.paymentMethod, 'online_momo');
  assert.ok(settled.json.lines.every((line: { paid: boolean }) => line.paid));
});

test('Paystack webhook and instant sandbox approval mark counter MoMo orders as paid', async () => {
  let instant = false;
  let expectedAmount = 0;
  const { call, app, mamas } = await ownerSetup({
    paystack: {
      chargeMomo: async (input) => ({
        status: instant ? 'success' : 'pay_offline',
        reference: input.reference,
      }),
      verify: async () => ({ status: 'success', amount: expectedAmount, currency: 'GHS' }),
    },
  });
  const owner = as('user_owner', OWNER);
  const waiter = as('user_waiter', WAITER);

  await call(
    'PUT',
    `/owner/venues/${mamas}/payment-settings/paystack`,
    { mode: 'test', publicKey: 'pk_test_goodpublickey', secretKey: SECRET },
    owner,
  );
  const menu = await call('GET', '/venues/mamas-kitchen/menu');
  const dish = menu.json.items.find(
    (item: { available: boolean; modifierGroups?: { required?: boolean }[] }) =>
      item.available && !(item.modifierGroups ?? []).some((g) => g.required),
  );
  assert.ok(dish);

  // Case 1: Paystack charge.success webhook settles a counter MoMo order (even if cashier closed the modal).
  const ord1 = (
    await call(
      'POST',
      `/owner/venues/${mamas}/orders`,
      {
        clientOrderId: randomUUID(),
        tableCode: null,
        lines: [{ menuItemId: dish.id, quantity: 1 }],
      },
      waiter,
    )
  ).json;
  expectedAmount = ord1.totalPesewas;
  const pay1 = (
    await call(
      'POST',
      `/owner/orders/${ord1.id}/momo-prompt`,
      { phone: '+233245551234', provider: 'mtn' },
      { ...waiter, 'Idempotency-Key': 'momo-webhook-1' },
    )
  ).json;
  const payload = JSON.stringify({
    event: 'charge.success',
    data: {
      reference: pay1.reference,
      status: 'success',
      amount: ord1.totalPesewas,
      currency: 'GHS',
    },
  });
  const hook = await app.request('/v1/webhooks/paystack', {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'x-paystack-signature': signWebhook(payload, SECRET),
    },
    body: payload,
  });
  assert.equal(hook.status, 200);
  const afterHook = (await call('GET', `/owner/orders/${ord1.id}`, undefined, waiter)).json;
  assert.equal(afterHook.paymentStatus, 'paid');
  assert.equal(afterHook.paidPesewas, ord1.totalPesewas);
  assert.equal(afterHook.paymentMethod, 'online_momo');

  // Case 2: Instant Paystack approval (common in test mode) settles immediately in the start response.
  instant = true;
  const ord2 = (
    await call(
      'POST',
      `/owner/venues/${mamas}/orders`,
      {
        clientOrderId: randomUUID(),
        tableCode: null,
        lines: [{ menuItemId: dish.id, quantity: 1 }],
      },
      waiter,
    )
  ).json;
  expectedAmount = ord2.totalPesewas;
  const pay2 = (
    await call(
      'POST',
      `/owner/orders/${ord2.id}/momo-prompt`,
      { phone: '+233551234987', provider: 'mtn' },
      { ...waiter, 'Idempotency-Key': 'momo-instant-1' },
    )
  ).json;
  assert.equal(pay2.status, 'succeeded');
  const afterInstant = (await call('GET', `/owner/orders/${ord2.id}`, undefined, waiter)).json;
  assert.equal(afterInstant.paymentStatus, 'paid');
  assert.equal(afterInstant.paidPesewas, ord2.totalPesewas);
  assert.equal(afterInstant.paymentMethod, 'online_momo');
});
