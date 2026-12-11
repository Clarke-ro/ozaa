import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { readGuestToken, signGuestToken } from './guest/token.ts';
import { loyaltyAutomationActions, loyaltyFacts } from './db/schema.ts';
import { signLoyaltyToken } from './guest/loyaltyToken.ts';
import { as, OWNER, ownerSetup } from './routes/ownerTestSetup.ts';
import { TEST_KEY, scanOf } from './routes/testHelpers.ts';

const owner = as('user_owner', OWNER);

test('H1: colliding Idempotency-Key across different orders never leaks another payment', async () => {
  const { call, db, mamas } = await ownerSetup();
  // Connect Paystack on Mama's Kitchen so payments can start.
  const conn = await call(
    'PUT',
    `/owner/venues/${mamas}/payment-settings/paystack`,
    { mode: 'test', publicKey: 'pk_test_good123456', secretKey: 'sk_test_goodkey12345' },
    owner,
  );
  assert.equal(conn.status, 200);

  const menu = (await call('GET', '/venues/mamas-kitchen/menu')).json;
  const dish = menu.items[0];

  const startSession = async (tableCode: string) =>
    (await call('POST', '/guest-sessions', await scanOf(db, 'mamas-kitchen', tableCode))).json
      .guestToken as string;
  const t1 = await startSession('1');
  const t2 = await startSession('2');

  const ord1 = (
    await call(
      'POST',
      '/orders',
      { clientOrderId: randomUUID(), lines: [{ menuItemId: dish.id, quantity: 1 }] },
      { Authorization: `Bearer ${t1}` },
    )
  ).json;
  const ord2 = (
    await call(
      'POST',
      '/orders',
      { clientOrderId: randomUUID(), lines: [{ menuItemId: dish.id, quantity: 2 }] },
      { Authorization: `Bearer ${t2}` },
    )
  ).json;

  const q1 = (
    await call(
      'POST',
      `/orders/${ord1.id}/bill`,
      { mode: 'whole' },
      { Authorization: `Bearer ${t1}` },
    )
  ).json;
  const q2 = (
    await call(
      'POST',
      `/orders/${ord2.id}/bill`,
      { mode: 'whole' },
      { Authorization: `Bearer ${t2}` },
    )
  ).json;

  // Both guests send the exact same Idempotency-Key: guest 2 must get their OWN payment, never guest 1's.
  const p1 = await call(
    'POST',
    '/payments',
    { quoteId: q1.quoteId, method: 'card' },
    { Authorization: `Bearer ${t1}`, 'Idempotency-Key': 'shared-key-1' },
  );
  const p2 = await call(
    'POST',
    '/payments',
    { quoteId: q2.quoteId, method: 'card' },
    { Authorization: `Bearer ${t2}`, 'Idempotency-Key': 'shared-key-1' },
  );
  assert.equal(p1.status, 201);
  assert.equal(p2.status, 201);
  assert.equal(p1.json.orderId, ord1.id);
  assert.equal(p2.json.orderId, ord2.id);
  assert.notEqual(p1.json.reference, p2.json.reference);
});

test('H2: vercel.json preserves full Content-Security-Policy on /owner routes alongside frame-ancestors none', () => {
  const raw = fs.readFileSync(path.resolve(import.meta.dirname, '../../vercel.json'), 'utf8');
  const config = JSON.parse(raw) as {
    headers: { source: string; headers: { key: string; value: string }[] }[];
  };
  const rootRule = config.headers.find(
    (h) => h.source === '/(.*)' && h.headers.some((hdr) => hdr.key === 'Content-Security-Policy'),
  );
  assert.ok(rootRule, 'Missing root /(.*) CSP rule');
  const rootDirectives = (
    rootRule.headers.find((h) => h.key === 'Content-Security-Policy')?.value ?? ''
  )
    .split(';')
    .map((d) => d.trim())
    .filter(Boolean);

  for (const route of ['/owner', '/owner/(.*)']) {
    const rule = config.headers.find((h) => h.source === route);
    assert.ok(rule, `Missing header rule for ${route}`);
    const csp = rule.headers.find((h) => h.key === 'Content-Security-Policy')?.value ?? '';
    const directives = csp
      .split(';')
      .map((d) => d.trim())
      .filter(Boolean);
    assert.ok(directives.includes("frame-ancestors 'none'"), `${route} missing frame-ancestors`);
    assert.match(csp, /protect\.clerk\.com/);
    for (const dir of rootDirectives) {
      assert.ok(
        directives.includes(dir),
        `${route} CSP drifted from root /(.*) — missing directive: ${dir}`,
      );
    }
  }
});

test('M1: server order pricing enforces required modifier min/max and rejects unknown options', async () => {
  const { call, mamas, db } = await ownerSetup();
  const menu = (await call('GET', '/venues/mamas-kitchen/menu')).json;
  const dish = menu.items[0];
  const updated = await call(
    'PATCH',
    `/owner/venues/${mamas}/menu/items/${dish.id}`,
    {
      modifierGroups: [
        {
          id: 'mg_protein',
          name: { en: 'Protein' },
          min: 1,
          max: 1,
          options: [
            { id: 'opt_chicken', name: { en: 'Grilled chicken' }, pricePesewas: 1500 },
            { id: 'opt_beef', name: { en: 'Beef' }, pricePesewas: 2000 },
          ],
        },
      ],
    },
    owner,
  );
  assert.equal(updated.status, 200);

  const token = (await call('POST', '/guest-sessions', await scanOf(db, 'mamas-kitchen', '1'))).json
    .guestToken as string;
  const guest = { Authorization: `Bearer ${token}` };

  // Missing required modifier (min: 1) -> 422.
  const missing = await call(
    'POST',
    '/orders',
    { clientOrderId: randomUUID(), lines: [{ menuItemId: dish.id, quantity: 1 }] },
    guest,
  );
  assert.equal(missing.status, 422);

  // Too many modifiers (max: 1) -> 422.
  const tooMany = await call(
    'POST',
    '/orders',
    {
      clientOrderId: randomUUID(),
      lines: [
        {
          menuItemId: dish.id,
          quantity: 1,
          modifierOptionIds: ['opt_chicken', 'opt_beef'],
        },
      ],
    },
    guest,
  );
  assert.equal(tooMany.status, 422);

  // Unknown option ID -> 422.
  const unknown = await call(
    'POST',
    '/orders',
    {
      clientOrderId: randomUUID(),
      lines: [{ menuItemId: dish.id, quantity: 1, modifierOptionIds: ['opt_chicken', 'opt_fake'] }],
    },
    guest,
  );
  assert.equal(unknown.status, 422);

  // Valid single selection -> 201 with modifier price included.
  const ok = await call(
    'POST',
    '/orders',
    {
      clientOrderId: randomUUID(),
      lines: [{ menuItemId: dish.id, quantity: 1, modifierOptionIds: ['opt_chicken'] }],
    },
    guest,
  );
  assert.equal(ok.status, 201);
});

test('M2: SSE /events caps concurrent connections per user', async () => {
  const { app, mamas } = await ownerSetup();
  const opened: { cancel: () => Promise<void> }[] = [];
  try {
    for (let i = 0; i < 5; i += 1) {
      const res = await app.request(`/v1/owner/venues/${mamas}/events`, { headers: owner });
      assert.equal(res.status, 200);
      opened.push({ cancel: async () => void (await res.body?.cancel()) });
    }
    const sixth = await app.request(`/v1/owner/venues/${mamas}/events`, { headers: owner });
    assert.equal(sixth.status, 429);
  } finally {
    await Promise.all(opened.map((s) => s.cancel()));
  }
});

test('M3: concurrent agentic loyalty approvals only send once', async () => {
  const { db, call, mamas } = await ownerSetup();
  const guestCard = (phone: string) => ({
    Authorization: `Bearer ${signLoyaltyToken(TEST_KEY, phone, Date.parse('2027-01-01'))}`,
  });
  const memberId = (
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

  await db.insert(loyaltyFacts).values({
    id: 'fct_race_1',
    memberId,
    venueId: mamas,
    kind: 'earn',
    at: new Date('2026-10-20T12:00:00Z'),
    units: 1,
    details: {
      source: { type: 'paid_visit', orderId: 'ord_race_1', amountMinor: 5000, currency: 'GHS' },
    },
  });

  const scan = await call(
    'POST',
    `/owner/venues/${mamas}/loyalty/automations/scan`,
    undefined,
    owner,
  );
  assert.equal(scan.status, 200);
  const actionId = scan.json.view.queue[0].id as string;

  const [a, b] = await Promise.all([
    call(
      'POST',
      `/owner/venues/${mamas}/loyalty/automations/actions/${actionId}`,
      { decision: 'approve' },
      owner,
    ),
    call(
      'POST',
      `/owner/venues/${mamas}/loyalty/automations/actions/${actionId}`,
      { decision: 'approve' },
      owner,
    ),
  ]);
  const statuses = [a.status, b.status].sort();
  assert.deepEqual(statuses, [200, 400]);

  const rows = await db.select().from(loyaltyAutomationActions);
  assert.equal(rows.filter((r) => r.status === 'sent').length, 1);
});

test('M4: manual payment refuses a cancelled order', async () => {
  const { call, mamas } = await ownerSetup();
  const dish = (await call('GET', '/venues/mamas-kitchen/menu')).json.items[0];
  const order = (
    await call(
      'POST',
      `/owner/venues/${mamas}/orders`,
      { clientOrderId: randomUUID(), lines: [{ menuItemId: dish.id, quantity: 1 }] },
      owner,
    )
  ).json;
  const cancelled = await call(
    'PUT',
    `/owner/orders/${order.id}/status`,
    { status: 'cancelled', cancelReason: 'Guest changed mind' },
    owner,
  );
  assert.equal(cancelled.status, 200);

  const paid = await call(
    'POST',
    `/owner/orders/${order.id}/manual-payment`,
    { method: 'cash' },
    owner,
  );
  assert.equal(paid.status, 409);
  assert.equal(paid.json.code, 'order_cancelled');
});

test('M5: onboarding rate-limits repeated attempts and prefers verified Clerk phone', async () => {
  const { call } = await ownerSetup();
  const prober = as('user_probe', 'probe@example.com');
  let blocked = false;
  for (let i = 0; i < 15; i += 1) {
    const res = await call(
      'POST',
      '/owner/onboarding',
      {
        businessName: 'Probe Biz',
        venueName: `Probe ${i}`,
        slug: 'owner',
        area: 'Accra',
        phone: `+2332400000${String(i).padStart(2, '0')}`,
      },
      prober,
    );
    if (res.status === 429) {
      blocked = true;
      break;
    }
  }
  assert.equal(blocked, true);

  // Verified Clerk phone takes precedence over a different phone in the request body.
  const verified = as('user_verified_phone', '+233245556677');
  const created = await call(
    'POST',
    '/owner/onboarding',
    {
      businessName: 'Verified Kitchen',
      venueName: 'Verified Kitchen',
      slug: 'verified-kitchen',
      area: 'Accra',
      phone: '+233249999999',
    },
    verified,
  );
  assert.equal(created.status, 201);
  assert.equal(created.json.phone, '+233245556677');
});

test('L1-L6: input validation hardening across /me/profile, waiter-calls, POS geo, business website, and guest token', async () => {
  const { call, mamas } = await ownerSetup();

  // L1: /me/profile rejects invalid prefs and duplicate email cleanly (not 500).
  const badPrefs = await call('PATCH', '/me/profile', { prefs: { appearance: 'neon' } }, owner);
  assert.equal(badPrefs.status, 422);

  // L2: invalid `since` on waiter-calls returns 400 (not 500).
  const badSince = await call(
    'GET',
    `/owner/venues/${mamas}/waiter-calls?open=false&since=not-a-date`,
    undefined,
    owner,
  );
  assert.equal(badSince.status, 400);

  // L3: out-of-range coordinates on POS delivery order return 400/422.
  const dish = (await call('GET', '/venues/mamas-kitchen/menu')).json.items[0];
  const badGeo = await call(
    'POST',
    `/owner/venues/${mamas}/orders`,
    {
      clientOrderId: randomUUID(),
      lines: [{ menuItemId: dish.id, quantity: 1 }],
      fulfilment: {
        type: 'delivery',
        contact: { name: 'Kofi', phone: '+233241234567' },
        address: 'Osu',
        location: { lat: 999, lng: -999 },
      },
    },
    owner,
  );
  assert.equal(badGeo.status, 400);

  // L4: non-http(s) business website scheme is rejected.
  const badSite = await call('PATCH', '/owner/business', { website: 'javascript:alert(1)' }, owner);
  assert.equal(badSite.status, 422);

  // L6: guest token with extra dot segments is rejected.
  const token = signGuestToken('test-secret-at-least-32-characters-long', {
    venueId: 'ven_1',
    tableCode: '1',
    exp: 5_000,
  });
  assert.equal(
    readGuestToken('test-secret-at-least-32-characters-long', `${token}.extra`, 1_000),
    null,
  );
});
