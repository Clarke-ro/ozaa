import { test } from 'node:test';
import assert from 'node:assert/strict';
import { eq } from 'drizzle-orm';
import * as schema from '../db/schema.ts';
import { ownerSetup } from '../routes/ownerTestSetup.ts';
import {
  CONNECTOR_RETENTION_DAYS,
  IDEMPOTENCY_RETENTION_DAYS,
  PII_RETENTION_DAYS,
  pruneRetention,
} from './retention.ts';

const DAY_MS = 24 * 60 * 60_000;
const NOW = Date.parse('2026-12-10T12:00:00Z');

test('pruneRetention anonymises PII older than 90 days while keeping financial records and recent data', async () => {
  const { db, mamas } = await ownerSetup();
  const oldPii = new Date(NOW - (PII_RETENTION_DAYS + 2) * DAY_MS);
  const freshPii = new Date(NOW - (PII_RETENTION_DAYS - 5) * DAY_MS);
  const oldIdem = new Date(NOW - (IDEMPOTENCY_RETENTION_DAYS + 1) * DAY_MS);
  const oldConn = new Date(NOW - (CONNECTOR_RETENTION_DAYS + 1) * DAY_MS);

  // Old served order (must anonymise contact + address, keep totalPesewas).
  await db.insert(schema.orders).values([
    {
      id: 'ord_old',
      venueId: mamas,
      number: 1,
      businessDay: '2026-09-01',
      source: 'delivery',
      channel: 'online',
      status: 'served',
      subtotalPesewas: 8_000,
      totalPesewas: 8_000,
      paidPesewas: 8_000,
      contact: { name: 'Ama Mensah', phone: '+233241234567' },
      deliveryAddress: '12 Oxford St, Osu',
      createdAt: oldPii,
      updatedAt: oldPii,
    },
    // Recent served order (must NOT be touched).
    {
      id: 'ord_fresh',
      venueId: mamas,
      number: 2,
      businessDay: '2026-10-01',
      source: 'delivery',
      channel: 'online',
      status: 'served',
      subtotalPesewas: 5_000,
      totalPesewas: 5_000,
      paidPesewas: 5_000,
      contact: { name: 'Kofi', phone: '+233249999999' },
      deliveryAddress: 'Labone',
      createdAt: freshPii,
      updatedAt: freshPii,
    },
    // An order still "preparing" after 90 days is stuck, not open: it loses its contact too.
    {
      id: 'ord_open',
      venueId: mamas,
      number: 3,
      businessDay: '2026-09-01',
      source: 'delivery',
      channel: 'online',
      status: 'preparing',
      subtotalPesewas: 5_000,
      totalPesewas: 5_000,
      contact: { name: 'Open Guest', phone: '+233240000111' },
      deliveryAddress: 'Cantonments',
      createdAt: oldPii,
      updatedAt: oldPii,
    },
  ]);

  await db.insert(schema.reservations).values([
    {
      id: 'res_old',
      venueId: mamas,
      startsAt: oldPii,
      durationMinutes: 90,
      partySize: 4,
      name: 'Esi',
      phone: '+233201111111',
      note: 'Window seat',
      status: 'seated',
      depositPesewas: 20_000,
      depositStatus: 'paid',
    },
    {
      id: 'res_fresh',
      venueId: mamas,
      startsAt: freshPii,
      durationMinutes: 90,
      partySize: 2,
      name: 'Yaw',
      phone: '+233202222222',
      status: 'booked',
    },
  ]);

  await db.insert(schema.feedback).values([
    {
      id: 'fbk_old',
      venueId: mamas,
      sentiment: 'negative',
      score: 20,
      text: 'Cold soup',
      contactName: 'Kojo',
      contactPhone: '+233240000222',
      createdAt: oldPii,
      visibleAfter: oldPii,
    },
    {
      id: 'fbk_fresh',
      venueId: mamas,
      sentiment: 'positive',
      score: 90,
      text: 'Great service',
      contactPhone: '+233240000333',
      createdAt: freshPii,
      visibleAfter: freshPii,
    },
  ]);

  await db.insert(schema.idempotencyKeys).values([
    { scope: 'order:s1', key: 'k_old', status: 201, body: {}, createdAt: oldIdem },
    { scope: 'order:s1', key: 'k_fresh', status: 201, body: {}, createdAt: new Date(NOW - DAY_MS) },
  ]);

  await db.insert(schema.connectorEvents).values([
    {
      id: 'cev_old',
      venueId: mamas,
      channel: 'chowdeck',
      key: 'CD-1:ORDER_CREATED',
      receivedAt: oldConn,
    },
    {
      id: 'cev_fresh',
      venueId: mamas,
      channel: 'chowdeck',
      key: 'CD-2:ORDER_CREATED',
      receivedAt: new Date(NOW - DAY_MS),
    },
  ]);

  await db.insert(schema.connectorJobs).values([
    {
      id: 'cjb_done_old',
      venueId: mamas,
      channel: 'chowdeck',
      job: { kind: 'publish_menu' },
      nextTryAt: oldConn,
      doneAt: oldConn,
      createdAt: oldConn,
    },
    {
      id: 'cjb_pending_old',
      venueId: mamas,
      channel: 'chowdeck',
      job: { kind: 'publish_menu' },
      nextTryAt: oldConn,
      createdAt: oldConn,
    },
  ]);

  const summary = await pruneRetention(db, NOW);
  assert.deepEqual(summary, {
    ordersAnonymised: 2,
    reservationsAnonymised: 1,
    feedbackAnonymised: 1,
    idempotencyDeleted: 1,
    connectorEventsDeleted: 1,
    connectorJobsDeleted: 1,
  });

  // Verify old order kept financial totals and lost PII; fresh order kept PII.
  const [oldOrder] = await db.select().from(schema.orders).where(eq(schema.orders.id, 'ord_old'));
  assert.equal(oldOrder!.totalPesewas, 8_000);
  assert.equal(oldOrder!.contact, null);
  assert.equal(oldOrder!.deliveryAddress, null);

  const [stuck] = await db.select().from(schema.orders).where(eq(schema.orders.id, 'ord_open'));
  assert.equal(stuck!.contact, null);
  assert.equal(stuck!.deliveryAddress, null);
  assert.equal(stuck!.totalPesewas, 5_000);

  const [freshOrder] = await db
    .select()
    .from(schema.orders)
    .where(eq(schema.orders.id, 'ord_fresh'));
  assert.deepEqual(freshOrder!.contact, { name: 'Kofi', phone: '+233249999999' });

  const [oldRes] = await db
    .select()
    .from(schema.reservations)
    .where(eq(schema.reservations.id, 'res_old'));
  assert.equal(oldRes!.depositPesewas, 20_000);
  assert.equal(oldRes!.name, null);
  assert.equal(oldRes!.phone, null);
  assert.equal(oldRes!.note, null);

  const [oldFbk] = await db.select().from(schema.feedback).where(eq(schema.feedback.id, 'fbk_old'));
  assert.equal(oldFbk!.text, 'Cold soup');
  assert.equal(oldFbk!.contactName, null);
  assert.equal(oldFbk!.contactPhone, null);

  // Pending connector job was NOT deleted; running a second time is a no-op.
  assert.equal((await db.select().from(schema.connectorJobs)).length, 1);
  assert.deepEqual(await pruneRetention(db, NOW), {
    ordersAnonymised: 0,
    reservationsAnonymised: 0,
    feedbackAnonymised: 0,
    idempotencyDeleted: 0,
    connectorEventsDeleted: 0,
    connectorJobsDeleted: 0,
  });
});

test('an order that is open now keeps its contact details, whatever its status', async () => {
  const { db, mamas } = await ownerSetup();
  const recent = new Date(NOW - 2 * 60 * 60_000);
  await db.insert(schema.orders).values(
    (['received', 'accepted', 'preparing', 'ready'] as const).map((status, i) => ({
      id: `ord_live_${status}`,
      venueId: mamas,
      number: 10 + i,
      businessDay: '2026-12-10',
      source: 'delivery' as const,
      channel: 'online' as const,
      status,
      subtotalPesewas: 5_000,
      totalPesewas: 5_000,
      contact: { name: 'Akos', phone: '+233240000444' },
      deliveryAddress: 'East Legon',
      createdAt: recent,
      updatedAt: recent,
    })),
  );
  assert.equal((await pruneRetention(db, NOW)).ordersAnonymised, 0);
  const rows = await db.select().from(schema.orders);
  assert.ok(rows.filter((r) => r.id.startsWith('ord_live_')).every((r) => r.contact && r.deliveryAddress));
});
