import { Hono } from 'hono';
import { and, eq } from 'drizzle-orm';
import { z } from 'zod';
import { recordActivity, staffActor } from '../activity/log.ts';
import { idempotencyKeys, promos } from '../db/schema.ts';
import { body, Problem } from '../http/problem.ts';
import { releaseExpiredHolds } from '../orders/orderInventory.ts';
import { saveOrder } from '../orders/orderStore.ts';
import { priceOrder } from '../orders/priceOrder.ts';
import { roleAt, ROLES, signedIn, type OwnerDeps } from '../owner/staff.ts';
import type { PromoRule } from '../shared/promos.ts';
import type { TaxSetup } from '../shared/types.ts';
import { menuOf, publicVenue, tableOf, venueRowById } from '../venues/venueData.ts';

const phone = z.string().regex(/^\+233\d{9}$/);
const orderBody = z.object({
  clientOrderId: z.string().uuid(),
  tableCode: z.string().min(1).max(12).nullish(),
  lines: z
    .array(
      z.object({
        menuItemId: z.string().min(1),
        quantity: z.number().int().min(1).max(50),
        modifierOptionIds: z.array(z.string()).optional(),
        note: z.string().max(140).optional(),
      }),
    )
    .min(1)
    .max(60),
  note: z.string().max(200).optional(),
  promoCode: z
    .string()
    .regex(/^[A-Z0-9]{3,20}$/)
    .optional(),
  fulfilment: z
    .object({
      type: z.enum(['pickup', 'delivery']),
      contact: z.object({ name: z.string().min(1).max(60), phone }),
      address: z.string().max(200).optional(),
      location: z
        .object({
          lat: z.number().finite().min(-90).max(90),
          lng: z.number().finite().min(-180).max(180),
        })
        .optional(),
    })
    .optional(),
});

/** Staff placing orders (a table, the counter, the phone) and the old refund call. */
export function ownerOrderEntryRoutes(deps: OwnerDeps) {
  const app = new Hono();
  const { db } = deps;

  /**
   * An order staff take: priced from the menu like a guest's, for a table, a pickup or delivery
   * with the customer's details, or a plain counter order. Works before the menu is published, so
   * staff can try it first. Owners, managers and waiters; the kitchen doesn't take orders.
   */
  app.post('/owner/venues/:venueId/orders', async (c) => {
    const who = await signedIn(c, deps);
    const venueId = c.req.param('venueId');
    const role = roleAt(who, venueId, ROLES.markPaid);
    const input = await body(c, orderBody);
    const row = await venueRowById(db, venueId);
    const tableCode = input.tableCode ?? null;
    if (tableCode && !(await tableOf(db, venueId, tableCode)))
      throw new Problem(422, 'validation', 'That table is not at this venue.');
    await releaseExpiredHolds(db, deps.now(), venueId);
    const [venue, menu, rules] = await Promise.all([
      publicVenue(db, row, deps.now()),
      menuOf(db, venueId, deps.now(), { includeMostOrdered: false }),
      db.select().from(promos).where(eq(promos.venueId, venueId)),
    ]);
    const priced = priceOrder({
      items: menu.items,
      venue,
      promos: rules
        .filter((r) => !r.deletedAt)
        .map((r) => ({
          ...(r.rule as PromoRule),
          id: r.id,
          usageCount: r.usageCount,
          enabled: r.enabled,
          code: r.code,
        })),
      tax: (row.tax as TaxSetup | null) ?? null,
      body: input,
      tableCode,
      now: deps.now(),
      counter: true,
    });
    const membership = who.memberships.find((m) => m.venueId === venueId);
    const staffStream = `staff:${membership?.id ?? who.user.id}`;
    const existing = await db
      .select({ key: idempotencyKeys.key })
      .from(idempotencyKeys)
      .where(
        and(
          eq(idempotencyKeys.scope, `order:${staffStream}`),
          eq(idempotencyKeys.key, input.clientOrderId),
        ),
      )
      .limit(1);
    // The Idempotency-Key scope is the staff member, so a double tap saves one order.
    const order = await saveOrder(db, {
      venueId,
      guestSessionId: staffStream,
      clientOrderId: input.clientOrderId,
      tableCode,
      note: input.note,
      priced,
      now: deps.now(),
    });
    if (existing.length === 0) {
      const place = order.tableCode
        ? `Table ${order.tableCode}`
        : order.source === 'delivery'
          ? 'Delivery'
          : order.source === 'pickup'
            ? 'Pickup'
            : 'Counter';
      await recordActivity(deps, {
        venueId,
        category: 'order',
        action: 'order.placed_pos',
        title: `Register order #${order.number} · ${place}`,
        detail: `${order.lines.reduce((n, l) => n + l.quantity, 0)} items`,
        actor: staffActor(who, role),
        target: { type: 'order', id: order.id },
        amountPesewas: order.totalPesewas,
        tableCode: order.tableCode,
        orderNumber: order.number,
      });
    }
    deps.nudge?.(venueId, ['orders']);
    return c.json(order, 201);
  });

  /**
   * The old split model's refund. Each venue now refunds in its own Paystack dashboard (Clarke,
   * 2026-11-08), and Cravins lists no transactions, so there is never one to refund here.
   */
  app.post('/owner/transactions/:transactionId/refund', async (c) => {
    await signedIn(c, deps);
    throw new Problem(404, 'not_found', 'Refund online payments from your Paystack dashboard.');
  });

  return app;
}
