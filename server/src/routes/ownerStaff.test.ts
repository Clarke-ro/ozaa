import { test } from 'node:test';
import assert from 'node:assert/strict';
import { eq } from 'drizzle-orm';
import { expectContract } from '../contract/contract.ts';
import { staffMemberships, staffUsers } from '../db/schema.ts';
import { as, OWNER, ownerSetup, WAITER } from './ownerTestSetup.ts';

const owner = as('user_owner', OWNER);

test('an invite makes their Clerk sign-in; their first sign-in by email joins them to the team', async () => {
  const { call, mamas, clerkCalls } = await ownerSetup();
  const base = `/owner/venues/${mamas}/staff`;
  const list = await call('GET', base, undefined, owner);
  expectContract('ownerListStaff', 200, list.json);
  assert.ok(list.json.items.some((m: { phoneMasked: string }) => m.phoneMasked === '020 *** 0001'));
  assert.equal((await call('GET', base, undefined, as('user_waiter', WAITER))).status, 403);

  const ask = {
    phone: '+233249990000',
    email: 'Esi@Example.com',
    firstName: 'Esi',
    role: 'waiter',
  };
  assert.equal((await call('POST', base, { ...ask, role: 'owner' }, owner)).status, 400);
  const invited = await call('POST', base, ask, owner);
  expectContract('ownerInviteStaff', 201, invited.json);
  assert.equal(invited.json.status, 'invited');
  assert.equal(invited.json.phoneMasked, '024 *** 0000');
  assert.deepEqual(clerkCalls, ['user esi@example.com']);
  assert.equal((await call('POST', base, ask, owner)).json.code, 'already_staff');

  // Esi signs in with the Clerk user the invite made: no phone needed, and she is now active.
  const me = await call('GET', '/me', undefined, as('user_clerk_esi', 'esi@example.com'));
  assert.equal(me.json.firstName, 'Esi');
  assert.deepEqual(
    me.json.venues.map((v: { role: string }) => v.role),
    ['waiter'],
  );
  const after = (await call('GET', base, undefined, owner)).json.items.find(
    (m: { id: string }) => m.id === invited.json.id,
  );
  assert.equal(after.status, 'active');

  // Someone else can't be invited with Esi's email.
  const taken = await call('POST', base, { ...ask, phone: '+233249990001' }, owner);
  assert.equal(taken.json.code, 'email_taken');
});

test('role and tables change, a PIN resets, and removing someone signs them out; never the owner', async () => {
  const { call, mamas, clerkCalls } = await ownerSetup();
  const base = `/owner/venues/${mamas}/staff`;
  const esi = (
    await call(
      'POST',
      base,
      { phone: '+233249990000', email: 'esi@example.com', firstName: 'Esi', role: 'waiter' },
      owner,
    )
  ).json;
  // A PIN reset or a sign-out only touches someone who has joined: Esi signs in first.
  await call('GET', '/me', undefined, as('user_clerk_esi', 'esi@example.com'));
  const items = (await call('GET', base, undefined, owner)).json.items;
  const ownerRow = items.find((m: { role: string }) => m.role === 'owner');

  const moved = await call(
    'PATCH',
    `${base}/${esi.id}`,
    { role: 'kitchen', tableCodes: ['1', '2'] },
    owner,
  );
  expectContract('ownerUpdateStaff', 200, moved.json);
  assert.equal(moved.json.role, 'kitchen');
  assert.equal(
    (await call('PATCH', `${base}/${ownerRow.id}`, { role: 'manager' }, owner)).json.code,
    'owner_role',
  );
  assert.equal((await call('PATCH', `${base}/${esi.id}`, {}, owner)).status, 400);

  const reset = await call('POST', `${base}/${esi.id}/reset-pin`, undefined, owner);
  assert.equal(reset.status, 204);
  expectContract('ownerResetStaffPin', 204, reset.json);
  assert.equal(
    (await call('POST', `${base}/${ownerRow.id}/sign-out`, undefined, owner)).json.code,
    'owner_sign_out',
  );
  const signedOut = await call('POST', `${base}/${esi.id}/sign-out`, undefined, owner);
  assert.equal(signedOut.status, 204);
  expectContract('ownerSignOutStaff', 204, signedOut.json);
  assert.equal(clerkCalls.at(-1), 'sign out user_clerk_esi');

  const revoked = await call('DELETE', `${base}/${esi.id}`, undefined, owner);
  assert.equal(revoked.status, 204);
  expectContract('ownerRevokeStaff', 204, revoked.json);
  assert.equal(
    (await call('GET', '/me', undefined, as('user_clerk_esi', 'esi@example.com'))).json.code,
    'not_staff',
  );
  assert.equal((await call('PATCH', `${base}/${esi.id}`, { role: 'waiter' }, owner)).status, 404);
  // Invited again later, she comes back.
  const back = await call(
    'POST',
    base,
    { phone: '+233249990000', firstName: 'Esi', role: 'viewer' },
    owner,
  );
  assert.equal(back.json.id, esi.id);
  assert.equal(back.json.role, 'viewer');
});

test("another venue's owner can't put their email on someone's account and sign in as them", async () => {
  const { call, db, mamas } = await ownerSetup();
  const bean = (await db.select().from(staffMemberships)).find((m) =>
    m.venueId.includes('bean'),
  )!.venueId;
  // Kojo works at Bean There and was invited by phone only, so he has no email and no sign-in yet.
  await db.insert(staffUsers).values({ id: 'usr_kojo', phone: '+233249991111', firstName: 'Kojo' });
  await db
    .insert(staffMemberships)
    .values({
      id: 'mem_kojo',
      venueId: bean,
      userId: 'usr_kojo',
      role: 'manager',
      status: 'invited',
    });
  // Rival owns Mama's Kitchen only.
  await db
    .insert(staffUsers)
    .values({
      id: 'usr_rival',
      phone: '+233249992222',
      firstName: 'Rival',
      clerkUserId: 'user_rival',
    });
  await db
    .insert(staffMemberships)
    .values({
      id: 'mem_rival',
      venueId: mamas,
      userId: 'usr_rival',
      role: 'owner',
      status: 'active',
    });

  const grab = await call(
    'POST',
    `/owner/venues/${mamas}/staff`,
    { phone: '+233249991111', email: 'rival@example.com', firstName: 'Kojo', role: 'waiter' },
    as('user_rival'),
  );
  assert.equal(grab.status, 409);
  expectContract('ownerInviteStaff', 409, grab.json);
  assert.equal(grab.json.code, 'email_not_yours');
  const [kojo] = await db.select().from(staffUsers).where(eq(staffUsers.id, 'usr_kojo'));
  assert.equal(kojo!.email, null);
  assert.equal(kojo!.clerkUserId, null);
  // And signing in with that email finds nobody.
  assert.equal(
    (await call('GET', '/me', undefined, as('user_clerk_rival2', 'rival@example.com'))).json.code,
    'not_staff',
  );

  // The owner of every venue Kojo works at can still add his email.
  const fine = await call(
    'POST',
    `/owner/venues/${mamas}/staff`,
    { phone: '+233249991111', email: 'kojo@example.com', firstName: 'Kojo', role: 'waiter' },
    owner,
  );
  assert.equal(fine.status, 201);
});
