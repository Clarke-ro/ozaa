import { test } from 'node:test';
import assert from 'node:assert/strict';
import { eq } from 'drizzle-orm';
import { expectContract } from '../contract/contract.ts';
import { staffMemberships, staffUsers } from '../db/schema.ts';
import { as, OWNER, ownerSetup, WAITER } from './ownerTestSetup.ts';

const owner = as('user_owner', OWNER);
const waiter = as('user_waiter', WAITER);

/** Venue ids by slug part, for the three sample venues Ama owns. */
async function sampleVenues(db: Awaited<ReturnType<typeof ownerSetup>>['db']) {
  const ids = [...new Set((await db.select().from(staffMemberships)).map((m) => m.venueId))];
  const find = (part: string) => ids.find((id) => id.includes(part))!;
  return { mamas: find('mama'), bean: find('bean'), auntie: find('akos') };
}

/** A second restaurant owner, signed in with a phone Clerk has checked. */
async function rivalVenue(call: Awaited<ReturnType<typeof ownerSetup>>['call']) {
  const rival = as('user_rival', '+233245550000');
  const made = await call(
    'POST',
    '/owner/onboarding',
    {
      businessName: 'Rival Group',
      venueName: 'Rival Spot',
      slug: 'rival-spot',
      area: 'Osu, Accra',
    },
    rival,
  );
  assert.equal(made.status, 201);
  return { rival, venueId: made.json.venues[0].venueId as string };
}

test('a phone typed at signup, unchecked by Clerk, never collects invites meant for that number', async () => {
  const { call, db, mamas } = await ownerSetup();
  // Someone signs in by email and types a number that isn't theirs.
  const squatter = as('user_squatter', 'squatter@example.com');
  const made = await call(
    'POST',
    '/owner/onboarding',
    {
      businessName: 'Squat Group',
      venueName: 'Squat Spot',
      slug: 'squat-spot',
      area: 'Osu, Accra',
      phone: '+233241110000',
    },
    squatter,
  );
  assert.equal(made.status, 201);
  const [row] = await db
    .select()
    .from(staffUsers)
    .where(eq(staffUsers.clerkUserId, 'user_squatter'));
  assert.equal(row!.phoneUnverified, true);

  // Ama invites the real owner of that number: the invite never lands on the squatter's account.
  const invite = await call(
    'POST',
    `/owner/venues/${mamas}/staff`,
    { phone: '+233241110000', firstName: 'Yaw', role: 'manager' },
    owner,
  );
  assert.equal(invite.status, 409);
  expectContract('ownerInviteStaff', 409, invite.json);
  assert.equal(invite.json.code, 'phone_unverified');
  const me = await call('GET', '/me', undefined, squatter);
  assert.deepEqual(
    me.json.venues.map((v: { name: string }) => v.name),
    ['Squat Spot'],
  );
  assert.deepEqual(me.json.pendingInvites, []);

  // A phone Clerk did check counts: that person can be invited (and must accept).
  const { rival } = await rivalVenue(call);
  const ok = await call(
    'POST',
    `/owner/venues/${mamas}/staff`,
    { phone: '+233245550000', firstName: 'Rival', role: 'viewer' },
    owner,
  );
  assert.equal(ok.status, 201);
  assert.equal((await call('GET', '/me', undefined, rival)).json.pendingInvites.length, 1);

  // Once Clerk checks the squatter's own number, the flag goes.
  await call('GET', '/me', undefined, as('user_squatter', '+233241110000'));
  const [after] = await db
    .select()
    .from(staffUsers)
    .where(eq(staffUsers.clerkUserId, 'user_squatter'));
  assert.equal(after!.phoneUnverified, false);
});

test('someone who already has an account must accept an invite before it gives them access', async () => {
  const { call, db } = await ownerSetup();
  const { bean, auntie } = await sampleVenues(db);
  // The waiter at Mama's Kitchen signs in, so their record has a Clerk account.
  assert.equal((await call('GET', '/me', undefined, waiter)).status, 200);

  const invited = await call(
    'POST',
    `/owner/venues/${bean}/staff`,
    { phone: WAITER, firstName: 'Kofi', role: 'manager' },
    owner,
  );
  assert.equal(invited.status, 201);
  assert.equal(invited.json.status, 'invited');

  // Signing in again does not turn it on.
  const me = await call('GET', '/me', undefined, waiter);
  expectContract('getMe', 200, me.json);
  assert.deepEqual(
    me.json.venues.map((v: { role: string }) => v.role),
    ['waiter'],
  );
  assert.equal(me.json.pendingInvites.length, 1);
  assert.deepEqual(me.json.pendingInvites[0], {
    id: invited.json.id,
    venueId: bean,
    name: me.json.pendingInvites[0].name,
    role: 'manager',
  });
  assert.equal((await call('GET', `/owner/venues/${bean}/loyalty`, undefined, waiter)).status, 403);
  const list = (await call('GET', `/owner/venues/${bean}/staff`, undefined, owner)).json.items;
  assert.equal(list.find((m: { id: string }) => m.id === invited.json.id).status, 'invited');

  // Nobody else can answer it.
  const notYours = await call('POST', `/me/invites/${invited.json.id}/accept`, undefined, owner);
  assert.equal(notYours.status, 404);
  expectContract('acceptMyInvite', 404, notYours.json);

  const accepted = await call('POST', `/me/invites/${invited.json.id}/accept`, undefined, waiter);
  assert.equal(accepted.status, 200);
  expectContract('acceptMyInvite', 200, accepted.json);
  assert.deepEqual(accepted.json.venues.map((v: { role: string }) => v.role).sort(), [
    'manager',
    'waiter',
  ]);
  assert.deepEqual(accepted.json.pendingInvites, []);
  assert.equal((await call('GET', `/owner/venues/${bean}/loyalty`, undefined, waiter)).status, 200);
  const joined = (await call('GET', `/owner/venues/${bean}/staff`, undefined, owner)).json.items;
  assert.equal(joined.find((m: { id: string }) => m.id === invited.json.id).status, 'active');
  // Accepting twice finds nothing to accept.
  assert.equal(
    (await call('POST', `/me/invites/${invited.json.id}/accept`, undefined, waiter)).status,
    404,
  );

  // A declined invite goes away for both sides.
  const second = await call(
    'POST',
    `/owner/venues/${auntie}/staff`,
    { phone: WAITER, firstName: 'Kofi', role: 'viewer' },
    owner,
  );
  assert.equal(second.status, 201, JSON.stringify(second.json));
  const declined = await call('POST', `/me/invites/${second.json.id}/decline`, undefined, waiter);
  assert.equal(declined.status, 204);
  expectContract('declineMyInvite', 204, declined.json);
  assert.deepEqual((await call('GET', '/me', undefined, waiter)).json.pendingInvites, []);
  const auntieList = (await call('GET', `/owner/venues/${auntie}/staff`, undefined, owner)).json
    .items;
  assert.equal(
    auntieList.some((m: { id: string }) => m.id === second.json.id),
    false,
  );
  const gone = await call('POST', `/me/invites/${second.json.id}/accept`, undefined, waiter);
  assert.equal(gone.status, 404);
});

test('someone with only a pending invite can still sign in, see it and accept it', async () => {
  const { call, db, mamas } = await ownerSetup();
  const { bean } = await sampleVenues(db);
  await call('GET', '/me', undefined, waiter);
  // Removed from Mama's Kitchen, then invited to Bean There.
  const mine = (await call('GET', `/owner/venues/${mamas}/staff`, undefined, owner)).json.items;
  const theirs = mine.find((m: { role: string }) => m.role === 'waiter');
  assert.equal(
    (await call('DELETE', `/owner/venues/${mamas}/staff/${theirs.id}`, undefined, owner)).status,
    204,
  );
  const invited = await call(
    'POST',
    `/owner/venues/${bean}/staff`,
    { phone: WAITER, firstName: 'Kofi', role: 'waiter' },
    owner,
  );
  const me = await call('GET', '/me', undefined, waiter);
  assert.equal(me.status, 200);
  assert.deepEqual(me.json.venues, []);
  assert.equal(me.json.pendingInvites[0].id, invited.json.id);
  assert.equal(
    (await call('POST', `/me/invites/${invited.json.id}/accept`, undefined, waiter)).status,
    200,
  );
});

test('before they accept, the owner sees only what they typed', async () => {
  const { call, db } = await ownerSetup();
  const { bean } = await sampleVenues(db);
  await call('GET', '/me', undefined, waiter);
  await db
    .update(staffUsers)
    .set({ firstName: 'Kwabena', lastName: 'Mensah', pinHash: 'hash', pinDeviceId: 'dev' })
    .where(eq(staffUsers.id, 'usr_waiter'));

  const invited = await call(
    'POST',
    `/owner/venues/${bean}/staff`,
    { phone: WAITER, firstName: 'Kofi', role: 'manager' },
    owner,
  );
  expectContract('ownerInviteStaff', 201, invited.json);
  assert.equal(invited.json.firstName, 'Kofi');
  assert.equal(invited.json.lastName, undefined);
  assert.equal(invited.json.lastActiveAt, null);
  assert.equal(invited.json.hasPin, false);
  assert.equal(invited.json.phoneMasked, '020 *** 0002');
  const listed = (
    await call('GET', `/owner/venues/${bean}/staff`, undefined, owner)
  ).json.items.find((m: { id: string }) => m.id === invited.json.id);
  assert.equal(listed.firstName, 'Kofi');
  assert.equal(listed.lastName, undefined);
  assert.equal(listed.hasPin, false);

  await call('POST', `/me/invites/${invited.json.id}/accept`, undefined, waiter);
  const after = (
    await call('GET', `/owner/venues/${bean}/staff`, undefined, owner)
  ).json.items.find((m: { id: string }) => m.id === invited.json.id);
  assert.equal(after.firstName, 'Kwabena');
  assert.equal(after.lastName, 'Mensah');
  assert.equal(after.hasPin, true);
});

test('an invite nobody accepted can only be removed: no sign-out, no PIN reset', async () => {
  const { call, db, clerkCalls } = await ownerSetup();
  const { bean } = await sampleVenues(db);
  await call('GET', '/me', undefined, waiter);
  await db
    .update(staffUsers)
    .set({ pinHash: 'hash', pinDeviceId: 'dev' })
    .where(eq(staffUsers.id, 'usr_waiter'));
  const invited = await call(
    'POST',
    `/owner/venues/${bean}/staff`,
    { phone: WAITER, firstName: 'Kofi', role: 'manager' },
    owner,
  );
  const base = `/owner/venues/${bean}/staff/${invited.json.id}`;

  const signOut = await call('POST', `${base}/sign-out`, undefined, owner);
  assert.equal(signOut.status, 409);
  expectContract('ownerSignOutStaff', 409, signOut.json);
  assert.equal(signOut.json.code, 'not_joined');
  const reset = await call('POST', `${base}/reset-pin`, undefined, owner);
  assert.equal(reset.status, 409);
  expectContract('ownerResetStaffPin', 409, reset.json);
  assert.equal(reset.json.code, 'not_joined');
  const [still] = await db.select().from(staffUsers).where(eq(staffUsers.id, 'usr_waiter'));
  assert.equal(still!.pinHash, 'hash');

  assert.equal((await call('DELETE', base, undefined, owner)).status, 204);
  assert.deepEqual(clerkCalls, []);
  // Their job at Mama's Kitchen is untouched.
  assert.equal((await call('GET', '/me', undefined, waiter)).json.venues.length, 1);
});

test("an owner can't sign out or wipe the PIN of someone who also works for another owner", async () => {
  const { call, db, mamas, clerkCalls } = await ownerSetup();
  await call('GET', '/me', undefined, waiter);
  await db
    .update(staffUsers)
    .set({ pinHash: 'hash', pinDeviceId: 'dev' })
    .where(eq(staffUsers.id, 'usr_waiter'));
  const { rival, venueId } = await rivalVenue(call);
  const job = await call(
    'POST',
    `/owner/venues/${venueId}/staff`,
    { phone: WAITER, firstName: 'Kofi', role: 'waiter' },
    rival,
  );
  assert.equal(
    (await call('POST', `/me/invites/${job.json.id}/accept`, undefined, waiter)).status,
    200,
  );

  const base = `/owner/venues/${mamas}/staff`;
  const mine = (await call('GET', base, undefined, owner)).json.items.find(
    (m: { role: string }) => m.role === 'waiter',
  );
  const signOut = await call('POST', `${base}/${mine.id}/sign-out`, undefined, owner);
  assert.equal(signOut.status, 409);
  assert.equal(signOut.json.code, 'works_elsewhere');
  const reset = await call('POST', `${base}/${mine.id}/reset-pin`, undefined, owner);
  assert.equal(reset.status, 409);
  assert.equal(reset.json.code, 'works_elsewhere');
  const [still] = await db.select().from(staffUsers).where(eq(staffUsers.id, 'usr_waiter'));
  assert.equal(still!.pinHash, 'hash');

  // Removing them still works, but leaves their other job signed in.
  assert.equal((await call('DELETE', `${base}/${mine.id}`, undefined, owner)).status, 204);
  assert.deepEqual(
    clerkCalls.filter((c) => c.startsWith('sign out')),
    [],
  );
  assert.deepEqual(
    (await call('GET', '/me', undefined, waiter)).json.venues.map((v: { name: string }) => v.name),
    ['Rival Spot'],
  );

  // The owner's own PIN is not reset from the staff list.
  const ownerRow = (await call('GET', base, undefined, owner)).json.items.find(
    (m: { role: string }) => m.role === 'owner',
  );
  assert.equal(
    (await call('POST', `${base}/${ownerRow.id}/reset-pin`, undefined, owner)).json.code,
    'owner_pin',
  );
});

test('my email only changes to one Clerk has checked for me', async () => {
  const { call, mamas } = await ownerSetup();
  const base = `/owner/venues/${mamas}/staff`;
  await call(
    'POST',
    base,
    { phone: '+233249990000', email: 'esi@example.com', firstName: 'Esi', role: 'waiter' },
    owner,
  );
  const esi = as('user_clerk_esi', 'esi@example.com');

  // Reserving someone else's address is refused, so their invite still works.
  const grab = await call('PATCH', '/me/profile', { email: 'victim@example.com' }, esi);
  assert.equal(grab.status, 422);
  expectContract('updateMyProfile', 422, grab.json);
  assert.equal(grab.json.code, 'email_not_verified');
  const victim = await call(
    'POST',
    base,
    { phone: '+233249990001', email: 'victim@example.com', firstName: 'Abena', role: 'waiter' },
    owner,
  );
  assert.equal(victim.status, 201);

  // The address Clerk checked is fine.
  const same = await call('PATCH', '/me/profile', { email: 'ESI@example.com' }, esi);
  assert.equal(same.status, 200);
  assert.equal(same.json.email, 'esi@example.com');
  // Signed in by phone, Clerk has checked no email: nothing can be set.
  assert.equal(
    (await call('PATCH', '/me/profile', { email: 'ama2@example.com' }, owner)).json.code,
    'email_not_verified',
  );
});
