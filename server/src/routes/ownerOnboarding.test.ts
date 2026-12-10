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

test('POST /owner/onboarding saves expanded profile, hours preset, accent, and custom starterTables', async () => {
  const { call } = await ownerSetup();
  const founder = as('user_expanded_founder', 'ama@cantonmentsgrill.com');

  const created = await call(
    'POST',
    '/owner/onboarding',
    {
      businessName: 'Cantonments Grill Ltd',
      venueName: 'Cantonments Grill',
      slug: 'cantonments-grill',
      area: 'Cantonments, Accra',
      street: 'Switchback Road',
      description: 'Charcoal grills and fresh sobolo.',
      firstName: 'Ama',
      phone: '+233245556677',
      category: 'chop_bar',
      cuisines: ['Ghanaian', 'Grills'],
      accent: '#0F7A55',
      hoursPreset: 'lunch_dinner',
      orderChannels: ['qr_tables', 'counter', 'online'],
      starterTables: 8,
    },
    founder,
  );
  assert.equal(created.status, 201);
  expectContract('ownerOnboard', 201, created.json);
  const venueId = created.json.venues[0].venueId as string;

  const venue = await call('GET', `/owner/venues/${venueId}`, undefined, founder);
  assert.equal(venue.status, 200);
  assert.equal(venue.json.description.en, 'Charcoal grills and fresh sobolo.');
  assert.equal(venue.json.theme.accent, '#0F7A55');
  assert.equal(venue.json.hours.weekly[0][0].opens, '11:00');
  assert.equal(venue.json.hours.weekly[0][0].closes, '23:00');

  const tables = await call('GET', `/owner/venues/${venueId}/tables`, undefined, founder);
  assert.equal(tables.status, 200);
  assert.equal(tables.json.items.length, 8);

  const biz = await call('GET', '/owner/business', undefined, founder);
  assert.equal(biz.status, 200);
  assert.deepEqual(biz.json.business.categories, ['chop_bar']);
  assert.deepEqual(biz.json.business.cuisines, ['Ghanaian', 'Grills']);
});
