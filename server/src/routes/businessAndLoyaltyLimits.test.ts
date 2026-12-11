import { test } from 'node:test';
import assert from 'node:assert/strict';
import { eq } from 'drizzle-orm';
import { expectContract } from '../contract/contract.ts';
import { businesses, staffMemberships, venues } from '../db/schema.ts';
import { as, OWNER, ownerSetup, WAITER } from './ownerTestSetup.ts';

const owner = as('user_owner', OWNER);
const waiter = as('user_waiter', WAITER);

test('tax and contact details of the business are for owners and managers only', async () => {
  const { call, db, mamas } = await ownerSetup();
  const [venue] = await db.select().from(venues).where(eq(venues.id, mamas));
  const [business] = await db.select().from(businesses).where(eq(businesses.id, venue!.businessId));
  await db
    .update(businesses)
    .set({
      profile: {
        ...(business!.profile as object),
        tin: 'C0012345678',
        registrationNumber: 'CS123456789',
        email: 'hi@mamas.com',
        phone: '+233200000009',
      },
    })
    .where(eq(businesses.id, business!.id));

  const asWaiter = await call('GET', '/owner/business', undefined, waiter);
  expectContract('ownerGetBusiness', 200, asWaiter.json);
  assert.equal(asWaiter.json.business.id, business!.id);
  for (const key of ['tin', 'registrationNumber', 'email', 'phone']) {
    assert.equal(key in asWaiter.json.business, false, key);
  }
  // A manager sees them.
  await db
    .update(staffMemberships)
    .set({ role: 'manager' })
    .where(eq(staffMemberships.id, 'mem_usr_waiter'));
  const asManager = (await call('GET', '/owner/business', undefined, waiter)).json.business;
  assert.equal(asManager.tin, 'C0012345678');
  assert.equal(asManager.phone, '+233200000009');
});

test('the loyalty programme saves only the fields the contract has', async () => {
  const { call, mamas } = await ownerSetup();
  const read = (await call('GET', `/owner/venues/${mamas}/loyalty`, undefined, owner)).json;
  const junk = await call(
    'PUT',
    `/owner/venues/${mamas}/loyalty`,
    { ...read, evil: 'x'.repeat(1000) },
    owner,
  );
  assert.equal(junk.status, 400);
  assert.equal(junk.json.code, 'programme_invalid');
  const badShape = await call(
    'PUT',
    `/owner/venues/${mamas}/loyalty`,
    { ...read, cooldown: 'forever' },
    owner,
  );
  assert.equal(badShape.status, 400);
  const fine = await call(
    'PUT',
    `/owner/venues/${mamas}/loyalty`,
    {
      ...read,
      cooldown: '4h',
      automations: { winbackDays: 14 },
      passAppearance: { bgHex: '#111111' },
    },
    owner,
  );
  assert.equal(fine.status, 200);
  assert.equal(fine.json.cooldown, '4h');
  assert.equal(fine.json.automations.winbackDays, 14);
});
