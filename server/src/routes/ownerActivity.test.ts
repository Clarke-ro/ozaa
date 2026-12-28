import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { expectContract } from '../contract/contract.ts';
import { staffMemberships, staffUsers } from '../db/schema.ts';
import type { ActivityLogEntry, ActivityLogPage } from '../shared/types.ts';
import { as, KITCHEN, OWNER, ownerSetup, WAITER } from './ownerTestSetup.ts';
import { scanOf } from './testHelpers.ts';

const owner = as('user_owner', OWNER);
const waiter = as('user_waiter', WAITER);
const kitchen = as('user_kitchen', KITCHEN);

test('activity log records across domains, enforces Act 843 zero-PII and idempotency', async () => {
  const { call, mamas, db, tick } = await ownerSetup();

  // 1. Shift note
  const note = await call(
    'POST',
    `/owner/venues/${mamas}/activity/shift-notes`,
    { kind: 'shift_start', note: 'Morning shift opened, cash drawer checked.' },
    owner,
  );
  assert.equal(note.status, 201);
  expectContract('ownerCreateShiftNote', 201, note.json);
  assert.equal(note.json.category, 'shift');
  assert.equal(note.json.action, 'shift.start');

  tick(60_000);

  // 2. Guest order + idempotent retry (must not duplicate log entry)
  const guestToken = (await call('POST', '/guest-sessions', await scanOf(db, 'mamas-kitchen', '4')))
    .json.guestToken;
  const guest = { Authorization: `Bearer ${guestToken}` };
  const dish = (await call('GET', '/venues/mamas-kitchen/menu')).json.items[0];
  const clientOrderId = randomUUID();
  const order1 = await call(
    'POST',
    '/orders',
    {
      clientOrderId,
      lines: [{ menuItemId: dish.id, quantity: 1 }],
    },
    guest,
  );
  assert.equal(order1.status, 201);
  const order2 = await call(
    'POST',
    '/orders',
    {
      clientOrderId,
      lines: [{ menuItemId: dish.id, quantity: 1 }],
    },
    guest,
  );
  assert.equal(order2.status, 201);

  tick(60_000);

  // 3. Manual payment
  const paid = await call(
    'POST',
    `/owner/orders/${order1.json.id}/manual-payment`,
    { method: 'cash', amountPesewas: order1.json.totalPesewas },
    owner,
  );
  assert.equal(paid.status, 200);

  tick(60_000);

  // 4. Table QR rotation
  const tables = await call('GET', `/owner/venues/${mamas}/tables`, undefined, owner);
  const tableId = tables.json.items[0].id;
  const rotated = await call('POST', `/owner/venues/${mamas}/tables/${tableId}/new-key`, {}, owner);
  assert.equal(rotated.status, 200);

  tick(60_000);

  // 5. Menu update (via auditMiddleware)
  const menuEdit = await call(
    'PATCH',
    `/owner/venues/${mamas}/menu/items/${dish.id}`,
    { available: false },
    owner,
  );
  assert.equal(menuEdit.status, 200);

  tick(60_000);

  // 6. Stock ingredient creation (via auditMiddleware)
  const ingredient = await call(
    'POST',
    `/owner/venues/${mamas}/ingredients`,
    { name: 'Jasmine rice', unit: 'kg', onHand: 20, lowAt: 5 },
    owner,
  );
  assert.equal(ingredient.status, 201);

  tick(60_000);

  // 7. Loyalty setting update (via auditMiddleware)
  const currentLoyalty = await call('GET', `/owner/venues/${mamas}/loyalty`, undefined, owner);
  assert.equal(currentLoyalty.status, 200);
  const loyaltyUpdate = await call(
    'PUT',
    `/owner/venues/${mamas}/loyalty`,
    { ...currentLoyalty.json, enabled: true },
    owner,
  );
  assert.equal(loyaltyUpdate.status, 200);

  tick(60_000);

  // 8. Guest review (immediate) + private guest feedback (2-hour delay)
  const review = await call(
    'POST',
    '/reviews',
    { stars: 5, orderId: order1.json.id, text: 'Great jollof!' },
    guest,
  );
  assert.equal(review.status, 201);

  const feedback = await call(
    'POST',
    '/feedback',
    { message: 'Please check the fan near the back.' },
    guest,
  );
  assert.equal(feedback.status, 201);

  tick(60_000);

  // 9. Venue settings update (via auditMiddleware)
  const venueEdit = await call(
    'PATCH',
    `/owner/venues/${mamas}`,
    { name: "Mama's Kitchen Osu" },
    owner,
  );
  assert.equal(venueEdit.status, 200);

  // 10. Reservation with guest PII (must never leak guest name/phone into log book)
  const reservation = await call(
    'POST',
    `/owner/venues/${mamas}/reservations`,
    {
      name: 'Kwame SecretName',
      phone: '+233249998877',
      partySize: 4,
      startsAt: '2026-11-17T19:00:00Z',
    },
    owner,
  );
  assert.equal(reservation.status, 201);

  // Read full log book before 2 hours pass: feedback must be hidden from both items & counts
  const listBefore = await call(
    'GET',
    `/owner/venues/${mamas}/activity?limit=50`,
    undefined,
    owner,
  );
  assert.equal(listBefore.status, 200);
  expectContract('ownerListActivityLog', 200, listBefore.json);
  const pageBefore = listBefore.json as ActivityLogPage;

  // All 9 categories recorded
  const categories = new Set(pageBefore.items.map((item) => item.category));
  for (const cat of [
    'shift',
    'order',
    'payment',
    'table',
    'menu',
    'stock',
    'loyalty',
    'guest',
    'settings',
  ] as const) {
    assert.ok(categories.has(cat), `expected category ${cat} to be logged`);
  }

  // Idempotent order retry logged only once
  const placedOrders = pageBefore.items.filter((item) => item.action === 'order.placed');
  assert.equal(placedOrders.length, 1);

  // Private guest feedback is NOT visible yet (2h Act 843 cooling-off delay)
  assert.equal(
    pageBefore.items.some((item) => item.action === 'guest.feedback_received'),
    false,
  );
  assert.equal(pageBefore.countsByCategory.guest, 1, 'only the review counts before 2h');

  // Act 843 zero-PII check
  const serialized = JSON.stringify(pageBefore);
  assert.equal(serialized.includes('Kwame SecretName'), false);
  assert.equal(serialized.includes('233249998877'), false);
  assert.equal(serialized.includes('Please check the fan'), false);

  // Advance clock by 2 hours + 1 minute: private feedback now appears (without raw message)
  tick(2 * 60 * 60 * 1000 + 60_000);
  const listAfter = await call(
    'GET',
    `/owner/venues/${mamas}/activity?category=guest`,
    undefined,
    owner,
  );
  assert.equal(listAfter.status, 200);
  const pageAfter = listAfter.json as ActivityLogPage;
  assert.equal(
    pageAfter.items.some((item) => item.action === 'guest.feedback_received'),
    true,
  );
  assert.equal(pageAfter.countsByCategory.guest, 2);
});

test('activity log enforces role category visibility, filters, cursor pagination and shift-note permissions', async () => {
  const { call, mamas, db, tick } = await ownerSetup();

  // Add a viewer and a staff_scanner to test full role visibility matrix
  for (const [id, phone, role] of [
    ['usr_viewer', '+233200000008', 'viewer'],
    ['usr_scanner', '+233200000009', 'staff_scanner'],
  ] as const) {
    await db.insert(staffUsers).values({ id, phone, firstName: role });
    await db
      .insert(staffMemberships)
      .values({ id: `mem_${id}`, venueId: mamas, userId: id, role, status: 'active' });
  }
  const viewer = as('user_viewer', '+233200000008');
  const scanner = as('user_scanner', '+233200000009');

  // Seed 4 entries across shift, settings, stock, and shift again
  await call(
    'POST',
    `/owner/venues/${mamas}/activity/shift-notes`,
    { kind: 'shift_start', note: 'First shift entry' },
    owner,
  );
  tick(10_000);
  await call('PATCH', `/owner/venues/${mamas}`, { name: "Mama's Kitchen 2" }, owner);
  tick(10_000);
  const ing = await call(
    'POST',
    `/owner/venues/${mamas}/ingredients`,
    { name: 'Tomato paste', unit: 'piece', onHand: 12, lowAt: 3 },
    owner,
  );
  assert.equal(ing.status, 201);
  tick(10_000);
  await call(
    'POST',
    `/owner/venues/${mamas}/activity/shift-notes`,
    { kind: 'handover', note: 'Evening handover ready' },
    kitchen,
  );

  // Waiter cannot see settings (even if explicitly requested)
  const waiterList = await call('GET', `/owner/venues/${mamas}/activity`, undefined, waiter);
  assert.equal(waiterList.status, 200);
  assert.equal(
    (waiterList.json as ActivityLogPage).items.some((i) => i.category === 'settings'),
    false,
  );
  assert.equal((waiterList.json as ActivityLogPage).countsByCategory.settings, undefined);
  const waiterSettings = await call(
    'GET',
    `/owner/venues/${mamas}/activity?category=settings`,
    undefined,
    waiter,
  );
  assert.equal((waiterSettings.json as ActivityLogPage).items.length, 0);

  // Kitchen sees shift + stock, never settings
  const kitchenList = await call('GET', `/owner/venues/${mamas}/activity`, undefined, kitchen);
  assert.equal(kitchenList.status, 200);
  const kitchenCats = new Set(
    (kitchenList.json as ActivityLogPage).items.map((item) => item.category),
  );
  assert.equal(kitchenCats.has('shift'), true);
  assert.equal(kitchenCats.has('stock'), true);
  assert.equal(kitchenCats.has('settings'), false);

  // Viewer sees all 9 categories (including settings) but cannot write shift notes
  const viewerList = await call('GET', `/owner/venues/${mamas}/activity`, undefined, viewer);
  assert.equal(viewerList.status, 200);
  assert.equal(
    (viewerList.json as ActivityLogPage).items.some((i) => i.category === 'settings'),
    true,
  );
  const viewerWrite = await call(
    'POST',
    `/owner/venues/${mamas}/activity/shift-notes`,
    { kind: 'note', note: 'Not allowed' },
    viewer,
  );
  assert.equal(viewerWrite.status, 403);

  // Staff scanner gets 403 on both read and write
  assert.equal(
    (await call('GET', `/owner/venues/${mamas}/activity`, undefined, scanner)).status,
    403,
  );
  assert.equal(
    (
      await call(
        'POST',
        `/owner/venues/${mamas}/activity/shift-notes`,
        { kind: 'note', note: 'No' },
        scanner,
      )
    ).status,
    403,
  );

  // Search filter (`q`)
  const search = await call('GET', `/owner/venues/${mamas}/activity?q=handover`, undefined, owner);
  assert.equal(search.status, 200);
  assert.equal((search.json as ActivityLogPage).items.length, 1);
  assert.match((search.json as ActivityLogPage).items[0]!.detail ?? '', /handover/i);

  // Cursor pagination (limit=2) returns all 4 entries with zero duplicates across pages
  const p1 = (await call('GET', `/owner/venues/${mamas}/activity?limit=2`, undefined, owner))
    .json as ActivityLogPage;
  assert.equal(p1.items.length, 2);
  assert.ok(p1.nextCursor, 'expected nextCursor on page 1');

  const p2 = (
    await call(
      'GET',
      `/owner/venues/${mamas}/activity?limit=2&cursor=${encodeURIComponent(p1.nextCursor!)}`,
      undefined,
      owner,
    )
  ).json as ActivityLogPage;
  assert.equal(p2.items.length, 2);
  assert.equal(p2.nextCursor, null);

  const ids = [...p1.items, ...p2.items].map((e: ActivityLogEntry) => e.id);
  assert.equal(new Set(ids).size, 4);
});
