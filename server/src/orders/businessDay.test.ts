import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { eq } from 'drizzle-orm';
import * as schema from '../db/schema.ts';
import { saveOrder } from './orderStore.ts';
import { ownerSetup } from '../routes/ownerTestSetup.ts';

test('daily order numbers follow the venue timezone instead of UTC', async () => {
  const { db, mamas } = await ownerSetup();
  // Nairobi is UTC+3: 22:30Z on Nov 16 is already 01:30 AM on Nov 17 in the restaurant.
  await db
    .update(schema.venues)
    .set({ timeZone: 'Africa/Nairobi' })
    .where(eq(schema.venues.id, mamas));

  const place = (iso: string) =>
    saveOrder(db, {
      venueId: mamas,
      guestSessionId: 'staff:test',
      clientOrderId: randomUUID(),
      tableCode: null,
      now: Date.parse(iso),
      priced: {
        lines: [
          {
            id: `oln_${randomUUID().replaceAll('-', '')}`,
            menuItemId: 'itm_1',
            name: 'Jollof',
            quantity: 1,
            modifiers: [],
            unitPricePesewas: 5_000,
            totalPesewas: 5_000,
            paid: false,
          },
        ],
        subtotalPesewas: 5_000,
        taxes: [],
        promoDiscounts: [],
        deliveryFeePesewas: 0,
        totalPesewas: 5_000,
        source: 'pickup',
        contact: null,
        deliveryAddress: null,
        etaMinutes: 15,
        stock: new Map(),
      },
    });

  // 20:30Z = 23:30 Nairobi (Nov 16) -> order #1 of Nov 16.
  const late = await place('2026-11-16T20:30:00Z');
  // 22:30Z = 01:30 Nairobi (Nov 17) -> must reset to order #1 of Nov 17, not #2 of Nov 16!
  const afterMidnight = await place('2026-11-16T22:30:00Z');

  assert.equal(late.number, 1);
  assert.equal(afterMidnight.number, 1);
  const rows = await db.select().from(schema.orders).where(eq(schema.orders.venueId, mamas));
  const byId = Object.fromEntries(rows.map((r) => [r.id, r.businessDay]));
  assert.equal(byId[late.id], '2026-11-16');
  assert.equal(byId[afterMidnight.id], '2026-11-17');
});
