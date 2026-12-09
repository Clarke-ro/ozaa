import { test } from 'node:test';
import assert from 'node:assert/strict';
import { expectContract } from '../contract/contract.ts';
import { as, KITCHEN, NOW, OWNER, WAITER, ownerSetup } from './ownerTestSetup.ts';

const owner = as('user_owner', OWNER);
const waiter = as('user_waiter', WAITER);
const kitchen = as('user_kitchen', KITCHEN);
const at = (minutes: number) => new Date(NOW + minutes * 60_000).toISOString();
// Sample numbers only: +233 20 000 01xx is a block no real phone uses.
const PHONE = '+233200000150';

async function setup() {
  const s = await ownerSetup();
  const base = `/owner/venues/${s.mamas}/reservations`;
  const tables = (await s.call('GET', `/owner/venues/${s.mamas}/tables`, undefined, owner)).json
    .items;
  return { ...s, base, table: (n: number) => tables[n - 1].id as string };
}

test('add a booking, list it by the venue day, edit it, cancel it', async () => {
  const { call, base, table } = await setup();
  const made = await call(
    'POST',
    base,
    {
      startsAt: at(120),
      partySize: 4,
      tableId: table(1),
      name: 'Efua Owusu',
      phone: PHONE,
      note: 'Window',
    },
    waiter,
  );
  assert.equal(made.status, 201);
  expectContract('ownerCreateReservation', 201, made.json);
  assert.equal(made.json.status, 'booked');
  // The venue has no settings yet: 90 minutes and no deposit.
  assert.equal(made.json.durationMinutes, 90);
  assert.equal(made.json.deposit, null);

  const list = await call('GET', `${base}?date=2026-11-16`, undefined, waiter);
  expectContract('ownerListReservations', 200, list.json);
  assert.deepEqual(
    list.json.items.map((r: { id: string }) => r.id),
    [made.json.id],
  );
  assert.equal(
    (await call('GET', `${base}?date=2026-11-17`, undefined, waiter)).json.items.length,
    0,
  );
  assert.equal((await call('GET', base, undefined, waiter)).status, 400);

  const edited = await call(
    'PATCH',
    `${base}/${made.json.id}`,
    { partySize: 6, note: null },
    waiter,
  );
  expectContract('ownerUpdateReservation', 200, edited.json);
  assert.deepEqual(
    [edited.json.partySize, edited.json.note, edited.json.name],
    [6, null, 'Efua Owusu'],
  );

  const cancelled = await call('POST', `${base}/${made.json.id}/cancel`, undefined, waiter);
  expectContract('ownerCancelReservation', 200, cancelled.json);
  assert.equal(cancelled.json.status, 'cancelled');
  const again = await call('PATCH', `${base}/${made.json.id}`, { partySize: 2 }, waiter);
  assert.deepEqual([again.status, again.json.code], [409, 'not_booked']);
  // Guest details are kept (Clarke, 9 Dec 2026): nothing is wiped.
  assert.equal(cancelled.json.phone, PHONE);
});

test('two live bookings at one table and time clash; a cancelled one does not', async () => {
  const { call, base, table } = await setup();
  const body = { startsAt: at(120), partySize: 2, tableId: table(2), name: 'A' };
  const first = await call('POST', base, body, owner);
  const clash = await call('POST', base, { ...body, name: 'B', startsAt: at(150) }, owner);
  assert.deepEqual([clash.status, clash.json.code], [409, 'table_taken']);
  await call('POST', `${base}/${first.json.id}/cancel`, undefined, owner);
  assert.equal(
    (await call('POST', base, { ...body, name: 'B', startsAt: at(150) }, owner)).status,
    201,
  );
  for (const bad of [
    { ...body, partySize: 0 },
    { ...body, name: '' },
    { ...body, phone: '12' },
    { ...body, durationMinutes: 20 },
  ]) {
    assert.equal((await call('POST', base, bad, owner)).status, 400, JSON.stringify(bad));
  }
});

test('the deposit comes from the venue settings; staff take it, owners and managers refund it', async () => {
  const { call, base, mamas } = await setup();
  const reservations = {
    defaultMinutes: 120,
    holdMinutes: 45,
    deposit: { mode: 'per_guest', amountPesewas: 5000 },
  };
  assert.equal(
    (await call('PATCH', `/owner/venues/${mamas}`, { reservations }, owner)).status,
    200,
  );
  const settings = (await call('GET', `/owner/venues/${mamas}`, undefined, owner)).json;
  assert.deepEqual(settings.reservations, reservations);
  // Guests never see the deposit rule on the public venue.
  assert.equal((await call('GET', '/venues/mamas-kitchen')).json.reservations, undefined);

  const made = (
    await call('POST', base, { startsAt: at(300), partySize: 3, name: 'Kojo Asante' }, waiter)
  ).json;
  assert.equal(made.durationMinutes, 120);
  assert.deepEqual(made.deposit, {
    amountPesewas: 15000,
    status: 'due',
    method: null,
    paidAt: null,
  });

  const key = { 'Idempotency-Key': '7d3f1c2a-5b6e-4f8a-9c0d-1e2f3a4b5c6d' };
  const paid = await call(
    'POST',
    `${base}/${made.id}/deposit`,
    { method: 'momo_merchant' },
    { ...waiter, ...key },
  );
  expectContract('ownerRecordDeposit', 200, paid.json);
  assert.deepEqual([paid.json.deposit.status, paid.json.deposit.method], ['paid', 'momo_merchant']);
  // The same tap again changes nothing; a new tap finds nothing due.
  assert.equal(
    (
      await call(
        'POST',
        `${base}/${made.id}/deposit`,
        { method: 'momo_merchant' },
        { ...waiter, ...key },
      )
    ).status,
    200,
  );
  assert.equal(
    (await call('POST', `${base}/${made.id}/deposit`, { method: 'cash' }, waiter)).json.code,
    'deposit_not_due',
  );

  assert.equal(
    (await call('POST', `${base}/${made.id}/deposit/refund`, undefined, waiter)).status,
    403,
  );
  const refunded = await call('POST', `${base}/${made.id}/deposit/refund`, undefined, owner);
  expectContract('ownerRefundDeposit', 200, refunded.json);
  assert.equal(refunded.json.deposit.status, 'refunded');
  assert.equal(
    (await call('POST', `${base}/${made.id}/deposit/refund`, undefined, owner)).json.code,
    'deposit_not_paid',
  );
});

test('a booking shows on the floor, seating it seats the table, and a busy table is refused', async () => {
  const { call, base, mamas, table } = await setup();
  const floor = () => call('GET', `/owner/venues/${mamas}/floor`, undefined, owner);
  const soon = (
    await call(
      'POST',
      base,
      { startsAt: at(30), partySize: 5, tableId: table(3), name: 'Yaw' },
      owner,
    )
  ).json;
  const booked = (await floor()).json.items.find((t: { id: string }) => t.id === table(3));
  assert.deepEqual(booked.nextBooking, {
    reservationId: soon.id,
    startsAt: soon.startsAt,
    partySize: 5,
    status: 'booked',
  });
  assert.equal(booked.status, 'free');

  const seated = await call('POST', `${base}/${soon.id}/seat`, {}, waiter);
  expectContract('ownerSeatReservation', 200, seated.json);
  assert.equal(seated.json.status, 'seated');
  const after = await floor();
  expectContract('ownerGetFloor', 200, after.json);
  const t3 = after.json.items.find((t: { id: string }) => t.id === table(3));
  assert.equal(t3.status, 'seated');
  assert.equal(t3.nextBooking.status, 'seated');

  // Another booking can't be seated where someone already sits.
  const other = (await call('POST', base, { startsAt: at(40), partySize: 2, name: 'Esi' }, owner))
    .json;
  const busy = await call('POST', `${base}/${other.id}/seat`, { tableId: table(3) }, owner);
  assert.deepEqual([busy.status, busy.json.code], [409, 'table_busy']);
  assert.equal((await call('POST', `${base}/${other.id}/seat`, {}, owner)).status, 400);
});

test('a no-show waits until 15 minutes after the time', async () => {
  const { call, base, tick } = await setup();
  const made = (await call('POST', base, { startsAt: at(10), partySize: 2, name: 'Adwoa' }, owner))
    .json;
  const early = await call('POST', `${base}/${made.id}/no-show`, undefined, owner);
  assert.deepEqual([early.status, early.json.code], [409, 'too_early']);
  tick(26 * 60_000);
  const late = await call('POST', `${base}/${made.id}/no-show`, undefined, owner);
  expectContract('ownerMarkNoShow', 200, late.json);
  assert.equal(late.json.status, 'no_show');
});

test('kitchen and other venues get no bookings; a double tap adds one; no phone in the logs', async () => {
  const { call, base, logs } = await setup();
  assert.equal((await call('GET', `${base}?date=2026-11-16`, undefined, kitchen)).status, 403);
  const bean = (await call('GET', '/venues/bean-there')).json.id;
  assert.equal(
    (await call('GET', `/owner/venues/${bean}/reservations?date=2026-11-16`, undefined, waiter))
      .status,
    403,
  );

  const key = { 'Idempotency-Key': '2b1a0c9d-8e7f-4a6b-9c5d-4e3f2a1b0c9d' };
  const body = { startsAt: at(200), partySize: 2, name: 'Twice', phone: PHONE };
  const one = await call('POST', base, body, { ...owner, ...key });
  const two = await call('POST', base, body, { ...owner, ...key });
  assert.equal(one.json.id, two.json.id);
  assert.equal(
    (await call('GET', `${base}?date=2026-11-16`, undefined, owner)).json.items.length,
    1,
  );
  assert.equal(JSON.stringify(logs).includes('200000150'), false);
});
