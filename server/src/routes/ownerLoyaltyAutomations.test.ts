import { test } from 'node:test';
import assert from 'node:assert/strict';
import { expectContract } from '../contract/contract.ts';
import { loyaltyFacts } from '../db/schema.ts';
import { signLoyaltyToken } from '../guest/loyaltyToken.ts';
import { as, OWNER, ownerSetup, WAITER } from './ownerTestSetup.ts';
import { TEST_KEY } from './testHelpers.ts';

const owner = as('user_owner', OWNER);
const waiter = as('user_waiter', WAITER);
const guestCard = (phone: string) => ({
  Authorization: `Bearer ${signLoyaltyToken(TEST_KEY, phone, Date.parse('2027-01-01'))}`,
});

test('loyalty automations: GET defaults, PATCH guardrails, SCAN opted-in only, APPROVE and DISMISS', async () => {
  const { db, call, mamas, tick } = await ownerSetup();

  // Waiters cannot access automations (DESK only).
  assert.equal(
    (await call('GET', `/owner/venues/${mamas}/loyalty/automations`, undefined, waiter)).status,
    403,
  );

  // Default view matches OpenAPI contract.
  const initial = await call('GET', `/owner/venues/${mamas}/loyalty/automations`, undefined, owner);
  assert.equal(initial.status, 200);
  expectContract('ownerGetLoyaltyAutomations', 200, initial.json);
  assert.equal(initial.json.settings.optedInOnly, true);
  assert.equal(initial.json.playbooks.length, 4);

  // PATCH updates budget and cooldown while keeping Act 843 optedInOnly true.
  const patched = await call(
    'PATCH',
    `/owner/venues/${mamas}/loyalty/automations`,
    { settings: { monthlyBudgetPesewas: 2000, cooldownDays: 10 } },
    owner,
  );
  assert.equal(patched.status, 200);
  expectContract('ownerUpdateLoyaltyAutomations', 200, patched.json);
  assert.equal(patched.json.settings.monthlyBudgetPesewas, 2000);
  assert.equal(patched.json.settings.cooldownDays, 10);

  // Enrol 2 members: Ama (marketing=true) and Kwame (marketing=false), both with a paid visit 25 days ago.
  const ama = (
    await call(
      'PUT',
      '/venues/mamas-kitchen/loyalty/me',
      {
        firstName: 'Ama',
        consent: { loyalty: true, marketing: true, textVersion: 'consent-2026-10-v1' },
      },
      guestCard('+233241111111'),
    )
  ).json.member.id as string;
  const kwame = (
    await call(
      'PUT',
      '/venues/mamas-kitchen/loyalty/me',
      {
        firstName: 'Kwame',
        consent: { loyalty: true, marketing: false, textVersion: 'consent-2026-10-v1' },
      },
      guestCard('+233242222222'),
    )
  ).json.member.id as string;

  const oldVisitAt = new Date('2026-10-20T12:00:00Z');
  await db.insert(loyaltyFacts).values([
    {
      id: 'fct_old_ama',
      memberId: ama,
      venueId: mamas,
      kind: 'earn',
      at: oldVisitAt,
      units: 1,
      details: {
        source: { type: 'paid_visit', orderId: 'ord_old_1', amountMinor: 5000, currency: 'GHS' },
      },
    },
    {
      id: 'fct_old_kwame',
      memberId: kwame,
      venueId: mamas,
      kind: 'earn',
      at: oldVisitAt,
      units: 1,
      details: {
        source: { type: 'paid_visit', orderId: 'ord_old_2', amountMinor: 5000, currency: 'GHS' },
      },
    },
  ]);

  // Run scan: only Ama (marketing=true) gets drafted; Kwame is skipped under Act 843.
  const scanned = await call(
    'POST',
    `/owner/venues/${mamas}/loyalty/automations/scan`,
    undefined,
    owner,
  );
  assert.equal(scanned.status, 200);
  expectContract('ownerScanLoyaltyAutomations', 200, scanned.json);
  assert.equal(scanned.json.createdCount, 1);
  assert.equal(scanned.json.view.queue.length, 1);
  const action = scanned.json.view.queue[0];
  assert.equal(action.memberId, ama);
  assert.equal(action.playbook, 'winback');

  // Approve with a custom message: moves to sent and updates monthly spend.
  const approved = await call(
    'POST',
    `/owner/venues/${mamas}/loyalty/automations/actions/${action.id}`,
    { decision: 'approve', message: 'Hi Ama, come back for 15% off Jollof!' },
    owner,
  );
  assert.equal(approved.status, 200);
  expectContract('ownerDecideLoyaltyAction', 200, approved.json);
  assert.equal(approved.json.status, 'sent');
  assert.equal(approved.json.message, 'Hi Ama, come back for 15% off Jollof!');

  // Deciding an already-sent action returns 400.
  assert.equal(
    (
      await call(
        'POST',
        `/owner/venues/${mamas}/loyalty/automations/actions/${action.id}`,
        { decision: 'dismiss' },
        owner,
      )
    ).status,
    400,
  );

  // Advance clock past cooldown; raise budget to 2400 (1200 already spent → 1200 left), scan again, then dismiss.
  tick(12 * 86_400_000);
  await call(
    'PATCH',
    `/owner/venues/${mamas}/loyalty/automations`,
    { settings: { monthlyBudgetPesewas: 2400 } },
    owner,
  );
  const scan2 = await call(
    'POST',
    `/owner/venues/${mamas}/loyalty/automations/scan`,
    undefined,
    owner,
  );
  assert.equal(scan2.json.createdCount, 1);
  const action2 = scan2.json.view.queue[0];

  // Lower cap below remaining cost so approving fails with 400 budget_exceeded.
  await call(
    'PATCH',
    `/owner/venues/${mamas}/loyalty/automations`,
    { settings: { monthlyBudgetPesewas: 1500 } },
    owner,
  );
  const overCap = await call(
    'POST',
    `/owner/venues/${mamas}/loyalty/automations/actions/${action2.id}`,
    { decision: 'approve' },
    owner,
  );
  assert.equal(overCap.status, 400);
  assert.equal(overCap.json.code, 'budget_exceeded');

  // Dismiss succeeds even when over cap.
  const dismissed = await call(
    'POST',
    `/owner/venues/${mamas}/loyalty/automations/actions/${action2.id}`,
    { decision: 'dismiss' },
    owner,
  );
  assert.equal(dismissed.status, 200);
  assert.equal(dismissed.json.status, 'dismissed');
});
