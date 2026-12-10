import { randomUUID } from 'node:crypto';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { expectContract } from '../contract/contract.ts';
import { as, OWNER, ownerSetup, WAITER } from '../routes/ownerTestSetup.ts';

test('GET /owner/venues/:venueId/shift-report reconciles cash, other methods, unpaid, and cashiers', async () => {
  const { call, mamas } = await ownerSetup();
  const owner = as('user_owner', OWNER);
  const waiter = as('user_waiter', WAITER);

  // Pick a real dish on Mama's Kitchen menu without required add-ons so prices come from the server.
  const menuRes = await call('GET', '/venues/mamas-kitchen/menu');
  assert.equal(menuRes.status, 200);
  const dish = menuRes.json.items.find(
    (item: { available: boolean; modifierGroups?: { required?: boolean }[] }) =>
      item.available && !(item.modifierGroups ?? []).some((g) => g.required),
  );
  assert.ok(dish, 'expected an available sample dish');
  const unitPrice = dish.salePricePesewas ?? dish.pricePesewas;

  const createCounterOrder = async (key: string, qty: number, who: Record<string, string>) => {
    const res = await call(
      'POST',
      `/owner/venues/${mamas}/orders`,
      {
        clientOrderId: randomUUID(),
        lines: [{ menuItemId: dish.id, quantity: qty, modifierOptionIds: [] }],
      },
      { ...who, 'Idempotency-Key': key },
    );
    assert.equal(res.status, 201, JSON.stringify(res.json));
    return res.json as { id: string; totalPesewas: number };
  };

  // 1. Waiter takes a cash order (qty 2)
  const cashOrder = await createCounterOrder('shift-cash-1', 2, waiter);
  const cashPaid = await call(
    'POST',
    `/owner/orders/${cashOrder.id}/manual-payment`,
    { method: 'cash' },
    { ...waiter, 'Idempotency-Key': 'shift-pay-cash-1' },
  );
  assert.equal(cashPaid.status, 200);

  // 2. Owner takes a MoMo merchant order (qty 1)
  const momoOrder = await createCounterOrder('shift-momo-1', 1, owner);
  const momoPaid = await call(
    'POST',
    `/owner/orders/${momoOrder.id}/manual-payment`,
    { method: 'momo_merchant' },
    { ...owner, 'Idempotency-Key': 'shift-pay-momo-1' },
  );
  assert.equal(momoPaid.status, 200);

  // 3. One open unpaid order (qty 1)
  const unpaidOrder = await createCounterOrder('shift-unpaid-1', 1, waiter);
  assert.equal(unpaidOrder.totalPesewas, unitPrice);

  // 4. One cancelled order (qty 1)
  const cancelledOrder = await createCounterOrder('shift-cancel-1', 1, owner);
  const cancelRes = await call(
    'PUT',
    `/owner/orders/${cancelledOrder.id}/status`,
    { status: 'cancelled', cancelReason: 'Changed mind' },
    owner,
  );
  assert.equal(cancelRes.status, 200);

  // Invalid date returns 400.
  const badDate = await call(
    'GET',
    `/owner/venues/${mamas}/shift-report?since=not-a-date`,
    undefined,
    owner,
  );
  assert.equal(badDate.status, 400);

  // Fetch today's Z-report as waiter (allowed for front-of-house staff).
  const res = await call('GET', `/owner/venues/${mamas}/shift-report`, undefined, waiter);
  assert.equal(res.status, 200);
  expectContract('ownerGetShiftReport', 200, res.json);

  assert.equal(res.json.currency, 'GHS');
  assert.equal(res.json.expectedCashPesewas, cashOrder.totalPesewas);
  assert.equal(res.json.momoMerchantPesewas, momoOrder.totalPesewas);
  assert.equal(res.json.cardMachinePesewas, 0);
  assert.equal(res.json.bankTransferPesewas, 0);
  assert.equal(res.json.onlinePesewas, 0);
  assert.equal(res.json.totalCollectedPesewas, cashOrder.totalPesewas + momoOrder.totalPesewas);
  assert.equal(res.json.unpaidCount, 1);
  assert.equal(res.json.unpaidPesewas, unpaidOrder.totalPesewas);
  assert.equal(res.json.cancelledCount, 1);
  assert.equal(res.json.byCashier.length, 2);

  const waiterSummary = res.json.byCashier.find((c: { role: string }) => c.role === 'waiter');
  assert.ok(waiterSummary);
  assert.equal(waiterSummary.orders, 1);
  assert.equal(waiterSummary.cashPesewas, cashOrder.totalPesewas);
  assert.equal(waiterSummary.totalPesewas, cashOrder.totalPesewas);

  const ownerSummary = res.json.byCashier.find((c: { role: string }) => c.role === 'owner');
  assert.ok(ownerSummary);
  assert.equal(ownerSummary.orders, 1);
  assert.equal(ownerSummary.cashPesewas, 0);
  assert.equal(ownerSummary.totalPesewas, momoOrder.totalPesewas);
});
