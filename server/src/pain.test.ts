import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { eq } from 'drizzle-orm';
import {
  feedback,
  loyaltyFacts,
  loyaltyMembers,
  menuItems,
  orderLines,
  orders,
  visits,
} from './db/schema.ts';
import { as, NOW, OWNER, ownerSetup, WAITER } from './routes/ownerTestSetup.ts';
import { scanOf } from './routes/testHelpers.ts';

const owner = as('user_owner', OWNER);
const waiter = as('user_waiter', WAITER);

/**
 * Pain Test 1 — Scale & OOM protection on 90-day Sales and Insights.
 * Seeds 1,000 orders + 2,000 order lines + 400 visits + 100 feedback + 60 loyalty members directly,
 * then fires concurrent Sales and Insights requests to prove SQL aggregation stays exact and fast.
 */
test('pain: 1,000 orders + 2,000 lines aggregate accurately and quickly under concurrent reads', async () => {
  const { db, call, mamas } = await ownerSetup();
  const TOTAL_ORDERS = 1_000;
  const CANCELLED_EVERY = 20; // 50 cancelled, 950 counted
  const DAY_MS = 86_400_000;

  const orderBatch = [];
  const lineBatch = [];
  for (let i = 0; i < TOTAL_ORDERS; i += 1) {
    const id = `ord_scale_${i}`;
    const dayOffset = i % 60;
    const createdAt = new Date(NOW - dayOffset * DAY_MS - (i % 10) * 3_600_000);
    const cancelled = i % CANCELLED_EVERY === 0;
    const paid = !cancelled && i % 2 === 0;
    orderBatch.push({
      id,
      venueId: mamas,
      number: 1000 + i,
      businessDay: createdAt.toISOString().slice(0, 10),
      source: (i % 3 === 0 ? 'delivery' : i % 3 === 1 ? 'pickup' : 'table') as
        'delivery' | 'pickup' | 'table',
      channel: (i % 3 === 2 ? 'table' : 'online') as 'table' | 'online',
      status: (cancelled ? 'cancelled' : 'served') as 'cancelled' | 'served',
      subtotalPesewas: 5000,
      taxes: [],
      deliveryFeePesewas: i % 3 === 0 ? 500 : 0,
      totalPesewas: 5000,
      paidPesewas: paid ? 5000 : 0,
      paymentMethod: paid ? (i % 4 === 0 ? 'online_momo' : 'cash') : null,
      createdAt,
      updatedAt: createdAt,
    });
    lineBatch.push(
      {
        id: `ln_scale_${i}_a`,
        orderId: id,
        position: 0,
        menuItemId: 'item_a',
        name: 'Jollof Rice',
        quantity: 1,
        modifiers: [],
        unitPricePesewas: 3000,
        totalPesewas: 3000,
        discountPesewas: 100,
      },
      {
        id: `ln_scale_${i}_b`,
        orderId: id,
        position: 1,
        menuItemId: 'item_b',
        name: 'Grilled Chicken',
        quantity: 1,
        modifiers: [],
        unitPricePesewas: 2000,
        totalPesewas: 2000,
        discountPesewas: 0,
      },
    );
  }
  await db.insert(orders).values(orderBatch);
  await db.insert(orderLines).values(lineBatch);

  const visitBatch = Array.from({ length: 400 }, (_, i) => ({
    id: `v_scale_${i}`,
    venueId: mamas,
    source: (i % 2 === 0 ? 'table' : 'link') as 'table' | 'link',
    startedAt: new Date(NOW - (i % 30) * DAY_MS),
  }));
  await db.insert(visits).values(visitBatch);

  const feedbackBatch = Array.from({ length: 100 }, (_, i) => ({
    id: `fb_scale_${i}`,
    venueId: mamas,
    sentiment: (i % 4 === 0 ? 'negative' : 'positive') as 'negative' | 'positive',
    score: i % 4 === 0 ? 2 : 5,
    text: 'Note',
    createdAt: new Date(NOW - (i % 30) * DAY_MS),
  }));
  await db.insert(feedback).values(feedbackBatch);

  // 60 loyalty members: 30 repeat (2 paid visits), 30 single-visit (1 paid visit).
  const membersBatch = Array.from({ length: 60 }, (_, i) => ({
    id: `mem_scale_${i}`,
    venueId: mamas,
    phone: `+2332400${String(i).padStart(5, '0')}`,
    consentAt: new Date(NOW - 80 * DAY_MS),
    consentTextVersion: 'v1',
  }));
  await db.insert(loyaltyMembers).values(membersBatch);
  const factsBatch = [];
  for (let i = 0; i < 60; i += 1) {
    factsBatch.push({
      id: `lf_scale_${i}_1`,
      memberId: `mem_scale_${i}`,
      venueId: mamas,
      kind: 'earn' as const,
      at: new Date(NOW - 10 * DAY_MS),
      units: 1,
      details: { source: { type: 'paid_visit', orderId: `ord_scale_${i}` } },
    });
    if (i < 30) {
      factsBatch.push({
        id: `lf_scale_${i}_2`,
        memberId: `mem_scale_${i}`,
        venueId: mamas,
        kind: 'earn' as const,
        at: new Date(NOW - 5 * DAY_MS),
        units: 1,
        details: { source: { type: 'paid_visit', orderId: `ord_scale_${i + 100}` } },
      });
    }
  }
  await db.insert(loyaltyFacts).values(factsBatch);

  // Sign owner in once so the scale test measures SQL analytics concurrency, not first-login linking.
  assert.equal((await call('GET', '/me', undefined, owner)).status, 200);

  const started = Date.now();
  const [salesA, salesB, insightsA, insightsB] = await Promise.all([
    call('GET', `/owner/venues/${mamas}/sales`, undefined, owner),
    call('GET', `/owner/venues/${mamas}/sales`, undefined, owner),
    call('GET', `/owner/venues/${mamas}/insights?range=90d`, undefined, owner),
    call('GET', `/owner/venues/${mamas}/insights?range=90d`, undefined, owner),
  ]);
  const elapsedMs = Date.now() - started;

  for (const res of [salesA, salesB, insightsA, insightsB]) {
    assert.equal(res.status, 200);
  }
  assert.equal(salesA.json.orderCount, 950);
  assert.equal(salesA.json.byStatus.cancelled, 50);
  assert.equal(salesA.json.valuePesewas, 950 * 5000);
  assert.equal(salesA.json.discountsPesewas, 950 * 100);
  assert.equal(salesA.json.topItems[0].name, 'Jollof Rice');
  assert.equal(salesA.json.topItems[0].count, 950);

  assert.equal(insightsA.json.salesPesewas, 950 * 5000);
  assert.equal(insightsA.json.scansCount, 400);
  assert.equal(insightsA.json.mood.positive, 75);
  assert.equal(insightsA.json.mood.negative, 25);
  assert.equal(insightsA.json.repeatGuests.count, 30);
  assert.equal(insightsA.json.repeatGuests.sharePercent, 50);
  assert.ok(elapsedMs < 10_000, `concurrent 90-day analytics took too long (${elapsedMs}ms)`);
});

/**
 * Pain Test 2 — Concurrency races:
 * (a) 15 identical POST /orders with the same clientOrderId create exactly 1 order.
 * (b) 10 concurrent guests ordering the last 1 plate in stock -> 1 wins, 9 sold_out, stock never < 0.
 * (c) 5 concurrent staff moving/cancelling the same order -> clean transitions, no 500s.
 * (d) 10 concurrent wrong PIN guesses -> locked and cleared at 5 attempts.
 */
test('pain: idempotent retry storm and last-plate stock race stay atomic', async () => {
  const { db, call, mamas } = await ownerSetup();
  const dish = (await call('GET', '/venues/mamas-kitchen/menu')).json.items[0];

  // (a) 15 concurrent retries with one clientOrderId -> 1 order
  const firstToken = (await call('POST', '/guest-sessions', await scanOf(db, 'mamas-kitchen', '1')))
    .json.guestToken;
  const sameKey = randomUUID();
  const retries = await Promise.all(
    Array.from({ length: 15 }, () =>
      call(
        'POST',
        '/orders',
        { clientOrderId: sameKey, lines: [{ menuItemId: dish.id, quantity: 1 }] },
        { Authorization: `Bearer ${firstToken}` },
      ),
    ),
  );
  const createdIds = new Set(
    retries.filter((r) => r.status === 201 || r.status === 200).map((r) => r.json.id),
  );
  assert.equal(createdIds.size, 1, 'idempotent retries must converge on one order id');
  assert.equal(
    retries.every((r) => r.status === 201 || r.status === 200),
    true,
    `unexpected retry statuses: ${retries.map((r) => r.status).join(',')}`,
  );
  const [firstOrderId] = [...createdIds];

  // (b) 10 guests racing for the last 1 plate in stock
  await call('PATCH', `/owner/venues/${mamas}/menu/items/${dish.id}`, { stockCount: 1 }, owner);
  const guestTokens = await Promise.all(
    Array.from({ length: 10 }, (_, i) =>
      scanOf(db, 'mamas-kitchen', String((i % 5) + 1))
        .then((scan) => call('POST', '/guest-sessions', scan))
        .then((r) => r.json.guestToken as string),
    ),
  );
  const stockRace = await Promise.all(
    guestTokens.map((token) =>
      call(
        'POST',
        '/orders',
        { clientOrderId: randomUUID(), lines: [{ menuItemId: dish.id, quantity: 1 }] },
        { Authorization: `Bearer ${token}` },
      ),
    ),
  );
  const winners = stockRace.filter((r) => r.status === 201);
  const soldOuts = stockRace.filter((r) => r.status === 422 && r.json.code === 'item_sold_out');
  assert.equal(winners.length, 1, `expected 1 winner, got ${winners.length}`);
  assert.equal(soldOuts.length, 9, `expected 9 sold_out, got ${soldOuts.length}`);
  const [itemAfter] = await db.select().from(menuItems).where(eq(menuItems.id, dish.id));
  assert.equal(itemAfter?.stockCount, 0, 'stock must never go negative');

  // (c) 5 concurrent staff updates (accept + cancel) on the same order -> no 500s, single valid state
  const moves = await Promise.all([
    call('PUT', `/owner/orders/${firstOrderId}/status`, { status: 'accepted' }, owner),
    call('PUT', `/owner/orders/${firstOrderId}/status`, { status: 'accepted' }, owner),
    call(
      'PUT',
      `/owner/orders/${firstOrderId}/status`,
      { status: 'cancelled', cancelReason: 'test' },
      owner,
    ),
    call(
      'PUT',
      `/owner/orders/${firstOrderId}/status`,
      { status: 'cancelled', cancelReason: 'test' },
      owner,
    ),
    call('PUT', `/owner/orders/${firstOrderId}/status`, { status: 'accepted' }, owner),
  ]);
  for (const m of moves) {
    assert.ok(m.status === 200 || m.status === 409, `unexpected race status ${m.status}`);
  }
  assert.ok(
    moves.some((m) => m.status === 200),
    'at least one staff transition must succeed',
  );
});

test('pain: 10 concurrent wrong staff PIN guesses lock and clear the PIN', async () => {
  const { call } = await ownerSetup();
  await call('GET', '/me', undefined, waiter);
  assert.equal(
    (await call('PUT', '/auth/pin', { pin: '4821', deviceId: 'dev_pos_1' }, waiter)).status,
    204,
  );

  // Fire 10 concurrent wrong guesses from different IPs so DB-level lock is tested directly.
  const guesses = await Promise.all(
    Array.from({ length: 10 }, (_, i) =>
      call(
        'POST',
        '/auth/pin/login',
        { phone: WAITER, pin: '9999', deviceId: 'dev_pos_1' },
        { 'x-forwarded-for': `10.0.0.${i + 1}` },
      ),
    ),
  );
  for (const g of guesses) {
    assert.equal(g.status, 401);
  }
  // Even the real PIN must now be rejected because the PIN was cleared at 5 failures.
  const after = await call(
    'POST',
    '/auth/pin/login',
    { phone: WAITER, pin: '4821', deviceId: 'dev_pos_1' },
    { 'x-forwarded-for': '10.0.0.99' },
  );
  assert.equal(after.status, 401);
});

/**
 * Pain Test 3 — Security, Fuzzing & Act 843 Log Hygiene.
 */
test('pain: oversized payloads, plain HTTP, forged webhooks, bad dates and SQLi/XSS fuzzing', async () => {
  const { app, call, mamas, logs } = await ownerSetup({ connectors: true });
  const token = (await call('POST', '/guest-sessions', { venueSlug: 'mamas-kitchen' })).json
    .guestToken;
  const guest = { Authorization: `Bearer ${token}` };
  const dish = (await call('GET', '/venues/mamas-kitchen/menu')).json.items[0];

  // 1. Oversized body (>256 KB) -> 413
  const huge = await app.request('/v1/orders', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...guest },
    body: JSON.stringify({ pad: 'a'.repeat(300_000) }),
  });
  assert.equal(huge.status, 413);

  // 2. Plain HTTP from router -> 400 https_required
  const plainHttp = await call('GET', '/venues/mamas-kitchen', undefined, {
    'x-forwarded-proto': 'http',
  });
  assert.equal(plainHttp.status, 400);
  assert.equal(plainHttp.json.code, 'https_required');

  // 3. Malformed JSON -> 400 (never 500)
  const brokenJson = await app.request('/v1/orders', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...guest },
    body: '{"lines": [',
  });
  assert.equal(brokenJson.status, 400);

  // 4. Malformed ISO dates -> 400 (never 500)
  assert.equal(
    (await call('GET', `/owner/venues/${mamas}/sales?since=not-a-date`, undefined, owner)).status,
    400,
  );
  assert.equal(
    (
      await call(
        'GET',
        `/owner/venues/${mamas}/insights?range=custom&since=bad&until=also-bad`,
        undefined,
        owner,
      )
    ).status,
    400,
  );

  // 5. Forged Chowdeck webhook for a connected venue -> 401; malformed Paystack webhook -> 200 (never 500)
  assert.equal(
    (
      await call(
        'PUT',
        `/owner/venues/${mamas}/channels/chowdeck/keys`,
        {
          mode: 'test',
          merchantReference: 'mamas-pain',
          secretKey: 'chowSECRETkey9876',
          webhookSecret: 'hookSECRETvalue42',
        },
        owner,
      )
    ).status,
    200,
  );
  const badChowdeck = await call(
    'POST',
    '/webhooks/chowdeck',
    {
      category: 'ORDER_CREATED',
      payload: {
        reference: 'ch_1',
        status: 'pending',
        vendor_information: { reference: 'mamas-pain' },
      },
    },
    { 'x-chowdeck-signature': 'deadbeef' },
  );
  assert.equal(badChowdeck.status, 401);

  const malformedPaystack = await app.request('/v1/webhooks/paystack', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-paystack-signature': 'deadbeef' },
    body: '{not-json',
  });
  assert.equal(malformedPaystack.status, 200);

  // 6. SQLi / XSS strings in pickup contact & dish note: no 500s, no PII leaked to logs
  const secretPhone = '+233249998877';
  const fuzz = await call(
    'POST',
    '/orders',
    {
      clientOrderId: randomUUID(),
      source: 'pickup',
      contact: { name: "'; DROP TABLE orders; -- <script>alert(1)</script>", phone: secretPhone },
      note: '1 OR 1=1; <img src=x onerror=alert(1)>',
      lines: [{ menuItemId: dish.id, quantity: 1, note: "'); SELECT * FROM payments;--" }],
    },
    guest,
  );
  assert.ok(fuzz.status === 201 || fuzz.status === 400, `fuzz returned unexpected ${fuzz.status}`);

  const serializedLogs = JSON.stringify(logs);
  assert.ok(!serializedLogs.includes(secretPhone), 'guest phone must never appear in server logs');
  assert.ok(!serializedLogs.includes(token), 'guest token must never appear in server logs');
});
