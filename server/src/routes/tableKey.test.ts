import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { expectContract } from '../contract/contract.ts';
import { as, KITCHEN, NOW, OWNER, ownerSetup } from './ownerTestSetup.ts';
import { eq } from 'drizzle-orm';
import { diningTables } from '../db/schema.ts';
import { newTableKey } from '../guest/tableKey.ts';
import { tableKeyOf } from './testHelpers.ts';

const owner = as('user_owner', OWNER);

/** The key in a QR address: …/t/12?k=KEY. */
const keyIn = (qrUrl: string) => new URL(qrUrl).searchParams.get('k') ?? '';

test('a table visit needs the key from the QR code; a guessed table code alone is refused', async () => {
  const { call, db } = await ownerSetup();
  // Sample tables share the published demo key; give these two their own, like a real venue's.
  for (const code of ['11', '12'])
    await db
      .update(diningTables)
      .set({ secret: newTableKey() })
      .where(eq(diningTables.id, `tbl_mamas-kitchen_${code}`));
  const key = await tableKeyOf(db, 'mamas-kitchen', '12');

  for (const body of [
    { venueSlug: 'mamas-kitchen', tableCode: '12' },
    { venueSlug: 'mamas-kitchen', tableCode: '12', tableKey: 'wrong-key' },
    { venueSlug: 'mamas-kitchen', tableCode: '12', tableKey: 'demo' },
    {
      venueSlug: 'mamas-kitchen',
      tableCode: '12',
      tableKey: await tableKeyOf(db, 'mamas-kitchen', '11'),
    },
  ]) {
    const refused = await call('POST', '/guest-sessions', body);
    assert.equal(refused.status, 403, JSON.stringify(body));
    expectContract('createGuestSession', 403, refused.json);
    assert.equal(refused.json.code, 'table_key_invalid');
  }

  const scan = await call('POST', '/guest-sessions', {
    venueSlug: 'mamas-kitchen',
    tableCode: '12',
    tableKey: key,
  });
  assert.equal(scan.status, 201);
  expectContract('createGuestSession', 201, scan.json);
  assert.equal(scan.json.table.code, '12');
  // The guest's copy of the table never carries the key back.
  assert.ok(!JSON.stringify(scan.json).includes(key));
});

test('a table visit lasts 2 hours; a venue-link visit still lasts 4', async () => {
  const { call, db } = await ownerSetup();
  const table = await call('POST', '/guest-sessions', {
    venueSlug: 'mamas-kitchen',
    tableCode: '12',
    tableKey: await tableKeyOf(db, 'mamas-kitchen', '12'),
  });
  assert.equal(Date.parse(table.json.expiresAt) - NOW, 2 * 3600_000);
  const link = await call('POST', '/guest-sessions', { venueSlug: 'mamas-kitchen' });
  assert.equal(Date.parse(link.json.expiresAt) - NOW, 4 * 3600_000);
});

test('the QR address and QR picture hold the key; a new key ends the old QR and its visits', async () => {
  const { call, db, mamas } = await ownerSetup();
  const base = `/owner/venues/${mamas}/tables`;
  const table = (await call('GET', base, undefined, owner)).json.items.find(
    (t: { code: string }) => t.code === '12',
  );
  const oldKey = await tableKeyOf(db, 'mamas-kitchen', '12');
  assert.equal(table.qrUrl, `https://cravins-app.vercel.app/mamas-kitchen/t/12?k=${oldKey}`);
  const qr = await call('GET', `${base}/${table.id}/qr`, undefined, owner);
  assert.match(qr.text, /^<svg /);

  // A guest at the table, with an open order.
  const guest = {
    Authorization: `Bearer ${
      (
        await call('POST', '/guest-sessions', {
          venueSlug: 'mamas-kitchen',
          tableCode: '12',
          tableKey: keyIn(table.qrUrl),
        })
      ).json.guestToken
    }`,
  };
  const dish = (await call('GET', '/venues/mamas-kitchen/menu')).json.items[0];
  const placed = await call(
    'POST',
    '/orders',
    { clientOrderId: randomUUID(), lines: [{ menuItemId: dish.id, quantity: 1 }] },
    guest,
  );
  assert.equal(placed.status, 201);

  // Only owners and managers may make a new QR code.
  assert.equal(
    (await call('POST', `${base}/${table.id}/new-key`, undefined, as('user_kitchen', KITCHEN)))
      .status,
    403,
  );
  assert.equal((await call('POST', `${base}/tbl_nope/new-key`, undefined, owner)).status, 404);
  const fresh = await call('POST', `${base}/${table.id}/new-key`, undefined, owner);
  assert.equal(fresh.status, 200);
  expectContract('ownerRotateTableKey', 200, fresh.json);
  const newKey = keyIn(fresh.json.qrUrl);
  assert.match(newKey, /^[A-Za-z0-9_-]{22}$/);
  assert.notEqual(newKey, oldKey);
  assert.equal(await tableKeyOf(db, 'mamas-kitchen', '12'), newKey);

  // The old visit ends everywhere: its order, the waiter, the Wi-Fi.
  assert.equal((await call('GET', `/orders/${placed.json.id}`, undefined, guest)).status, 401);
  assert.equal(
    (
      await call(
        'POST',
        '/waiter-calls',
        { reason: 'other' },
        { ...guest, 'Idempotency-Key': randomUUID() },
      )
    ).status,
    401,
  );
  assert.equal((await call('GET', '/venues/mamas-kitchen/wifi', undefined, guest)).status, 401);
  // The old QR code no longer starts a visit; the new one does.
  assert.equal(
    (
      await call('POST', '/guest-sessions', {
        venueSlug: 'mamas-kitchen',
        tableCode: '12',
        tableKey: oldKey,
      })
    ).status,
    403,
  );
  assert.equal(
    (
      await call('POST', '/guest-sessions', {
        venueSlug: 'mamas-kitchen',
        tableCode: '12',
        tableKey: newKey,
      })
    ).status,
    201,
  );
  // Another table's visit is untouched.
  const other = await call('POST', '/guest-sessions', {
    venueSlug: 'mamas-kitchen',
    tableCode: '5',
    tableKey: await tableKeyOf(db, 'mamas-kitchen', '5'),
  });
  assert.equal(
    (
      await call('GET', '/venues/mamas-kitchen/wifi', undefined, {
        Authorization: `Bearer ${other.json.guestToken}`,
      })
    ).status,
    200,
  );
});

test('new tables get their own random keys', async () => {
  const { call, db, mamas } = await ownerSetup();
  const added = await call(
    'POST',
    `/owner/venues/${mamas}/tables`,
    { codes: ['Patio-1', 'Patio-2'] },
    owner,
  );
  const [one, two] = added.json.items.map((t: { qrUrl: string }) => keyIn(t.qrUrl));
  assert.ok(one && two && one !== two);
  assert.equal(await tableKeyOf(db, 'mamas-kitchen', 'Patio-1'), one);
});

test('the Wi-Fi password is for table visits only, not for anyone who opens the venue link', async () => {
  const { call, db } = await ownerSetup();
  const link = (await call('POST', '/guest-sessions', { venueSlug: 'mamas-kitchen' })).json
    .guestToken;
  const linkWifi = await call('GET', '/venues/mamas-kitchen/wifi', undefined, {
    Authorization: `Bearer ${link}`,
  });
  assert.equal(linkWifi.status, 404);
  expectContract('getWifi', 404, linkWifi.json);
  const table = (
    await call('POST', '/guest-sessions', {
      venueSlug: 'mamas-kitchen',
      tableCode: '3',
      tableKey: await tableKeyOf(db, 'mamas-kitchen', '3'),
    })
  ).json.guestToken;
  const wifi = await call('GET', '/venues/mamas-kitchen/wifi', undefined, {
    Authorization: `Bearer ${table}`,
  });
  assert.equal(wifi.status, 200);
  assert.equal((await call('GET', '/venues/mamas-kitchen/wifi')).status, 401);
});
