import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  feedback,
  loyaltyFacts,
  loyaltyMembers,
  orderLines,
  orders,
  visits,
} from '../db/schema.ts';
import { seedSamples } from '../db/seedSamples.ts';
import { testDb } from '../db/testDb.ts';
import { orderFromRows } from '../orders/orderStore.ts';
import { insightsReport, rangeWindow } from '../shared/insights.ts';
import { salesReport } from '../shared/sales.ts';
import { queryInsightsReport } from './insightsQuery.ts';
import { queryPreviousSales, querySalesReport } from './salesQuery.ts';

async function seedAnalyticsFixture() {
  const db = await testDb();
  const { venueIds } = await seedSamples(db);
  const venueId = venueIds[0]!;

  // Orders span UTC midnight so a non-UTC time zone (America/New_York, UTC-5 in Nov) places
  // ord_1 on 2026-11-15 21:30 instead of 2026-11-16 02:30.
  const orderRows = [
    {
      id: 'ord_1',
      venueId,
      number: 1,
      businessDay: '2026-11-15',
      source: 'table' as const,
      channel: 'table' as const,
      status: 'served' as const,
      subtotalPesewas: 10000,
      taxes: [
        { code: 'vat', label: 'VAT', amountPesewas: 1500 },
        { code: 'nhil', label: 'NHIL', amountPesewas: 250 },
        { code: 'getfund', label: 'GETFund', amountPesewas: 250 },
      ],
      deliveryFeePesewas: 0,
      totalPesewas: 12000,
      paidPesewas: 12000,
      paymentMethod: 'online_momo',
      createdAt: new Date('2026-11-16T02:30:00Z'),
      updatedAt: new Date('2026-11-16T02:35:00Z'),
    },
    {
      id: 'ord_2',
      venueId,
      number: 2,
      businessDay: '2026-11-16',
      source: 'delivery' as const,
      channel: 'online' as const,
      status: 'ready' as const,
      subtotalPesewas: 15000,
      taxes: [
        { code: 'vat', label: 'VAT', amountPesewas: 2250 },
        { code: 'nhil', label: 'NHIL', amountPesewas: 375 },
        { code: 'getfund', label: 'GETFund', amountPesewas: 375 },
      ],
      deliveryFeePesewas: 2000,
      totalPesewas: 20000,
      paidPesewas: 20000,
      paymentMethod: 'online_card',
      createdAt: new Date('2026-11-16T14:15:00Z'),
      updatedAt: new Date('2026-11-16T14:20:00Z'),
    },
    {
      id: 'ord_3',
      venueId,
      number: 3,
      businessDay: '2026-11-16',
      source: 'pickup' as const,
      channel: 'online' as const,
      status: 'preparing' as const,
      subtotalPesewas: 8000,
      taxes: [],
      deliveryFeePesewas: 0,
      totalPesewas: 8000,
      paidPesewas: 8000,
      paymentMethod: 'cash',
      createdAt: new Date('2026-11-16T14:45:00Z'),
      updatedAt: new Date('2026-11-16T14:50:00Z'),
    },
    {
      id: 'ord_4',
      venueId,
      number: 4,
      businessDay: '2026-11-16',
      source: 'table' as const,
      channel: 'table' as const,
      status: 'accepted' as const,
      subtotalPesewas: 6000,
      taxes: [],
      deliveryFeePesewas: 0,
      totalPesewas: 6000,
      // Part-paid still counts as unpaid in salesReport.
      paidPesewas: 3000,
      paymentMethod: 'cash',
      createdAt: new Date('2026-11-16T18:00:00Z'),
      updatedAt: new Date('2026-11-16T18:05:00Z'),
    },
    {
      id: 'ord_5',
      venueId,
      number: 5,
      businessDay: '2026-11-16',
      source: 'table' as const,
      channel: 'table' as const,
      status: 'received' as const,
      subtotalPesewas: 4500,
      taxes: [],
      deliveryFeePesewas: 0,
      totalPesewas: 4500,
      paidPesewas: 0,
      paymentMethod: null,
      createdAt: new Date('2026-11-16T19:00:00Z'),
      updatedAt: new Date('2026-11-16T19:00:00Z'),
    },
    {
      id: 'ord_cancelled',
      venueId,
      number: 6,
      businessDay: '2026-11-16',
      source: 'delivery' as const,
      channel: 'online' as const,
      status: 'cancelled' as const,
      subtotalPesewas: 9900,
      taxes: [{ code: 'vat', label: 'VAT', amountPesewas: 1000 }],
      deliveryFeePesewas: 1500,
      totalPesewas: 12400,
      paidPesewas: 0,
      paymentMethod: null,
      createdAt: new Date('2026-11-16T15:00:00Z'),
      updatedAt: new Date('2026-11-16T15:05:00Z'),
    },
    // Previous-period order (2026-11-13)
    {
      id: 'ord_prev',
      venueId,
      number: 1,
      businessDay: '2026-11-13',
      source: 'table' as const,
      channel: 'table' as const,
      status: 'served' as const,
      subtotalPesewas: 7000,
      taxes: [],
      deliveryFeePesewas: 0,
      totalPesewas: 7000,
      paidPesewas: 7000,
      paymentMethod: 'cash',
      createdAt: new Date('2026-11-13T12:00:00Z'),
      updatedAt: new Date('2026-11-13T12:05:00Z'),
    },
  ];
  await db.insert(orders).values(orderRows);

  const lineRows = [
    {
      id: 'ln_1',
      orderId: 'ord_1',
      position: 0,
      menuItemId: 'item_jollof',
      name: 'Jollof Rice',
      quantity: 2,
      modifiers: [],
      unitPricePesewas: 5000,
      totalPesewas: 10000,
      discountPesewas: 500,
    },
    {
      id: 'ln_2',
      orderId: 'ord_2',
      position: 0,
      menuItemId: 'item_banku',
      name: 'Banku & Tilapia',
      quantity: 1,
      modifiers: [],
      unitPricePesewas: 15000,
      totalPesewas: 15000,
      discountPesewas: 1000,
    },
    {
      id: 'ln_3',
      orderId: 'ord_3',
      position: 0,
      menuItemId: 'item_jollof',
      name: 'Jollof Rice',
      quantity: 1,
      modifiers: [],
      unitPricePesewas: 8000,
      totalPesewas: 8000,
      discountPesewas: 0,
    },
    {
      id: 'ln_4',
      orderId: 'ord_4',
      position: 0,
      menuItemId: 'item_waakye',
      name: 'Waakye',
      quantity: 3,
      modifiers: [],
      unitPricePesewas: 2000,
      totalPesewas: 6000,
      discountPesewas: 250,
    },
    {
      id: 'ln_5',
      orderId: 'ord_5',
      position: 0,
      menuItemId: 'item_kelewele',
      name: 'Kelewele',
      quantity: 2,
      modifiers: [],
      unitPricePesewas: 2250,
      totalPesewas: 4500,
      discountPesewas: 0,
    },
    {
      id: 'ln_cancelled',
      orderId: 'ord_cancelled',
      position: 0,
      menuItemId: 'item_jollof',
      name: 'Jollof Rice',
      quantity: 9,
      modifiers: [],
      unitPricePesewas: 1100,
      totalPesewas: 9900,
      discountPesewas: 999,
    },
    {
      id: 'ln_prev',
      orderId: 'ord_prev',
      position: 0,
      menuItemId: 'item_jollof',
      name: 'Jollof Rice',
      quantity: 1,
      modifiers: [],
      unitPricePesewas: 7000,
      totalPesewas: 7000,
      discountPesewas: 0,
    },
  ];
  await db.insert(orderLines).values(lineRows);

  // Visits, feedback and loyalty facts for Insights equivalence
  await db.insert(visits).values([
    { id: 'v_1', venueId, source: 'table', startedAt: new Date('2026-11-16T14:05:00Z') },
    { id: 'v_2', venueId, source: 'link', startedAt: new Date('2026-11-16T14:35:00Z') },
    { id: 'v_3', venueId, source: 'table', startedAt: new Date('2026-11-16T18:10:00Z') },
  ]);

  await db.insert(feedback).values([
    {
      id: 'fb_1',
      venueId,
      sentiment: 'positive',
      score: 5,
      text: 'Great',
      createdAt: new Date('2026-11-16T14:40:00Z'),
    },
    {
      id: 'fb_2',
      venueId,
      sentiment: 'negative',
      score: 1,
      text: 'Slow',
      createdAt: new Date('2026-11-16T15:10:00Z'),
    },
    {
      id: 'fb_3',
      venueId,
      sentiment: 'neutral',
      score: 3,
      text: 'Okay',
      createdAt: new Date('2026-11-16T16:10:00Z'),
    },
  ]);

  await db.insert(loyaltyMembers).values([
    {
      id: 'mem_repeat',
      venueId,
      phone: '+233240000001',
      consentAt: new Date('2026-11-01T00:00:00Z'),
      consentTextVersion: 'v1',
    },
    {
      id: 'mem_once',
      venueId,
      phone: '+233240000002',
      consentAt: new Date('2026-11-01T00:00:00Z'),
      consentTextVersion: 'v1',
    },
  ]);

  await db.insert(loyaltyFacts).values([
    {
      id: 'lf_1',
      memberId: 'mem_repeat',
      venueId,
      kind: 'earn',
      at: new Date('2026-11-15T12:00:00Z'),
      units: 1,
      details: { source: { type: 'paid_visit', orderId: 'ord_1' } },
    },
    {
      id: 'lf_2',
      memberId: 'mem_repeat',
      venueId,
      kind: 'earn',
      at: new Date('2026-11-16T14:20:00Z'),
      units: 1,
      details: { source: { type: 'paid_visit', orderId: 'ord_2' } },
    },
    {
      id: 'lf_3',
      memberId: 'mem_once',
      venueId,
      kind: 'earn',
      at: new Date('2026-11-16T14:50:00Z'),
      units: 1,
      details: { source: { type: 'paid_visit', orderId: 'ord_3' } },
    },
    // Non-paid-visit earn (birthday/staff) should NOT make mem_once a repeat guest.
    {
      id: 'lf_4',
      memberId: 'mem_once',
      venueId,
      kind: 'earn',
      at: new Date('2026-11-16T15:00:00Z'),
      units: 1,
      details: { source: { type: 'manual' } },
    },
    // Claim fact should NOT count as a paid visit.
    {
      id: 'lf_5',
      memberId: 'mem_once',
      venueId,
      kind: 'claim',
      at: new Date('2026-11-16T15:05:00Z'),
      units: 1,
      details: { code: 'ABCD', rewardId: 'r1', title: 'Free drink' },
    },
  ]);

  const savedOrders = await db.select().from(orders);
  const savedLines = await db.select().from(orderLines);
  const inMemoryOrders = savedOrders.map((row) =>
    orderFromRows(
      row,
      savedLines.filter((l) => l.orderId === row.id),
    ),
  );

  return { db, venueId, inMemoryOrders };
}

test('querySalesReport matches shared salesReport identically across time zones, taxes and payment methods', async () => {
  const { db, venueId, inMemoryOrders } = await seedAnalyticsFixture();
  const since = new Date('2026-11-15T00:00:00Z');
  const until = new Date('2026-11-17T00:00:00Z');
  const windowOrders = inMemoryOrders.filter(
    (o) => Date.parse(o.createdAt) >= since.getTime() && Date.parse(o.createdAt) < until.getTime(),
  );

  for (const timeZone of ['Africa/Accra', 'America/New_York']) {
    for (const taxEnabled of [false, true]) {
      const expected = salesReport(windowOrders, timeZone, { taxEnabled });
      const actual = await querySalesReport(db, venueId, { since, until }, timeZone, {
        taxEnabled,
      });
      assert.deepEqual(actual, expected, `mismatch for ${timeZone} taxEnabled=${taxEnabled}`);
    }
  }

  // Previous window totals
  const prev = await queryPreviousSales(db, venueId, {
    since: new Date('2026-11-13T00:00:00Z'),
    until: new Date('2026-11-15T00:00:00Z'),
  });
  assert.deepEqual(prev, { orderCount: 1, valuePesewas: 7000, avgPesewas: 7000 });

  const emptyPrev = await queryPreviousSales(db, venueId, {
    since: new Date('2026-11-01T00:00:00Z'),
    until: new Date('2026-11-05T00:00:00Z'),
  });
  assert.equal(emptyPrev, null);
});

test('queryInsightsReport matches shared insightsReport for today (hourly) and 7d (daily) ranges', async () => {
  const { db, venueId, inMemoryOrders } = await seedAnalyticsFixture();
  const now = Date.parse('2026-11-16T20:00:00Z');
  const timeZone = 'Africa/Accra';

  const visitRows = [
    { startedAt: '2026-11-16T14:05:00.000Z' },
    { startedAt: '2026-11-16T14:35:00.000Z' },
    { startedAt: '2026-11-16T18:10:00.000Z' },
  ];
  const feedbackRows = [
    { sentiment: 'positive' as const, createdAt: '2026-11-16T14:40:00.000Z' },
    { sentiment: 'negative' as const, createdAt: '2026-11-16T15:10:00.000Z' },
    { sentiment: 'neutral' as const, createdAt: '2026-11-16T16:10:00.000Z' },
  ];

  for (const range of ['today', '7d'] as const) {
    const span = rangeWindow(range, now + 1, timeZone);
    const repeatGuests =
      range === 'today' ? { count: 0, sharePercent: 0 } : { count: 1, sharePercent: 50 };
    const expected = insightsReport({
      range,
      since: span.since,
      until: span.until,
      timeZone,
      orders: inMemoryOrders,
      visits: visitRows,
      feedback: feedbackRows,
      repeatGuests,
    });
    const actual = await queryInsightsReport(db, {
      venueId,
      range,
      since: new Date(span.since),
      until: new Date(span.until),
      timeZone,
    });
    assert.deepEqual(actual, expected, `insights mismatch for range=${range}`);
  }
});
