import { test } from 'node:test';
import assert from 'node:assert/strict';
import { orders } from '../db/schema.ts';
import { ownerSetup } from '../routes/ownerTestSetup.ts';
import { listOwnerOrders } from './listOrders.ts';

/** Five finished orders at one venue; two share a creation time, so the id breaks the tie. */
async function fiveOrders() {
  const setup = await ownerSetup();
  const at = ['10:00', '11:00', '11:00', '12:00', '13:00'];
  await setup.db.insert(orders).values(
    at.map((time, i) => ({
      id: `ord_${i}`,
      venueId: setup.mamas,
      number: i + 1,
      businessDay: '2026-12-07',
      status: 'served' as const,
      subtotalPesewas: 1000,
      totalPesewas: 1000,
      createdAt: new Date(`2026-12-07T${time}:00Z`),
    })),
  );
  return setup;
}

test('pages go back in time, newest first, every order once', async () => {
  const { db, mamas } = await fiveOrders();
  const seen: string[] = [];
  let cursor: string | undefined;
  let pages = 0;
  do {
    const page = await listOwnerOrders(db, mamas, {
      statuses: ['served'],
      live: false,
      cursor,
      pageSize: 2,
    });
    seen.push(...page.items.map((o) => o.id));
    cursor = page.nextCursor ?? undefined;
    pages += 1;
  } while (cursor && pages < 10);
  assert.deepEqual(seen, ['ord_4', 'ord_3', 'ord_2', 'ord_1', 'ord_0']);
  assert.equal(pages, 3);
});

test('a short page has no next cursor', async () => {
  const { db, mamas } = await fiveOrders();
  const page = await listOwnerOrders(db, mamas, { statuses: ['served'], live: false });
  assert.equal(page.items.length, 5);
  assert.equal(page.nextCursor, null);
});

test('a cursor that is not ours is a 400', async () => {
  const { call, mamas } = await fiveOrders();
  const { as, OWNER } = await import('../routes/ownerTestSetup.ts');
  const res = await call(
    'GET',
    `/owner/venues/${mamas}/orders?cursor=nonsense`,
    undefined,
    as('user_owner', OWNER),
  );
  assert.equal(res.status, 400);
});
