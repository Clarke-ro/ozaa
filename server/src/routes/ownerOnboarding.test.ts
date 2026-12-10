import { test } from 'node:test';
import assert from 'node:assert/strict';
import { expectContract } from '../contract/contract.ts';
import { as, OWNER, ownerSetup } from './ownerTestSetup.ts';

test('POST /owner/onboarding creates a new business, unpublished venue, starter tables, and owner', async () => {
  const { call } = await ownerSetup();
  const brandNew = as('user_new_founder', 'founder@osugrill.com');

  // Unauthenticated caller is refused with 401.
  assert.equal(
    (
      await call('POST', '/owner/onboarding', {
        businessName: 'Osu Grill Group',
        venueName: 'Osu Grill House',
        slug: 'osu-grill-house',
        area: 'Osu, Accra',
      })
    ).status,
    401,
  );

  // Reserved slug is rejected with 400.
  const reserved = await call(
    'POST',
    '/owner/onboarding',
    {
      businessName: 'Bad Group',
      venueName: 'Owner',
      slug: 'owner',
      area: 'Accra',
    },
    brandNew,
  );
  assert.equal(reserved.status, 400);
  expectContract('ownerOnboard', 400, reserved.json);

  // Missing phone when signing in by email returns 400.
  const noPhone = await call(
    'POST',
    '/owner/onboarding',
    {
      businessName: 'Osu Grill Group',
      venueName: 'Osu Grill House',
      slug: 'osu-grill-house',
      area: 'Osu, Accra',
    },
    brandNew,
  );
  assert.equal(noPhone.status, 400);
  expectContract('ownerOnboard', 400, noPhone.json);

  // Existing slug is rejected with 409.
  const taken = await call(
    'POST',
    '/owner/onboarding',
    {
      businessName: 'Copycat',
      venueName: 'Mama Copy',
      slug: 'mamas-kitchen',
      area: 'Accra',
      phone: '+233241112233',
    },
    brandNew,
  );
  assert.equal(taken.status, 409);
  expectContract('ownerOnboard', 409, taken.json);

  // Valid signup creates the account and first venue.
  const created = await call(
    'POST',
    '/owner/onboarding',
    {
      businessName: 'Osu Grill Group',
      venueName: 'Osu Grill House',
      slug: 'osu-grill-house',
      area: 'Osu, Accra',
      firstName: 'Kwame',
      phone: '+233241112233',
    },
    brandNew,
  );
  assert.equal(created.status, 201);
  expectContract('ownerOnboard', 201, created.json);
  assert.equal(created.json.firstName, 'Kwame');
  assert.equal(created.json.venues.length, 1);
  assert.equal(created.json.venues[0].role, 'owner');
  const venueId = created.json.venues[0].venueId as string;

  // Caller can now use normal /me and owner venue endpoints immediately.
  const me = await call('GET', '/me', undefined, brandNew);
  assert.equal(me.status, 200);
  assert.equal(me.json.venues[0].venueId, venueId);

  const tables = await call('GET', `/owner/venues/${venueId}/tables`, undefined, brandNew);
  assert.equal(tables.status, 200);
  assert.equal(tables.json.items.length, 5);

  // Already-onboarded owner cannot run onboarding a second time.
  const existingOwner = await call(
    'POST',
    '/owner/onboarding',
    {
      businessName: 'Another',
      venueName: 'Another Place',
      slug: 'another-place',
      area: 'Accra',
      phone: '+233249998877',
    },
    as('user_owner', OWNER),
  );
  assert.equal(existingOwner.status, 409);
  expectContract('ownerOnboard', 409, existingOwner.json);
});
