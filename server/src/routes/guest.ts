import { Hono, type Context } from 'hono';
import { and, eq } from 'drizzle-orm';
import { z } from 'zod';
import { GUEST_ACTOR, recordActivity } from '../activity/log.ts';
import { clientIp, type GuestLimits } from '../http/rateLimit.ts';
import type { Db } from '../db/client.ts';
import { idempotencyKeys, promos } from '../db/schema.ts';
import { bearerOf, checkGuest } from '../guest/checkGuest.ts';
import type { GuestClaims } from '../guest/token.ts';
import { jsonWithEtag } from '../http/etag.ts';
import { body, Problem } from '../http/problem.ts';
import { memberForOrder } from '../loyalty/paidOrder.ts';
import { makeQuote } from '../orders/billQuote.ts';
import { guestOrderLimits } from '../orders/guestOrderLimits.ts';
import { releaseExpiredHolds } from '../orders/orderInventory.ts';
import { orderById, saveOrder } from '../orders/orderStore.ts';
import { priceOrder } from '../orders/priceOrder.ts';
import { pesewas } from '../shared/brand.ts';
import { MAX_CUSTOM_TIP_PESEWAS } from '../shared/quoteBill.ts';
import type { PromoRule } from '../shared/promos.ts';
import type { TaxSetup } from '../shared/types.ts';
import {
  menuOf,
  offersOf,
  paymentSettingsOf,
  publicVenue,
  venueRowById,
  venueRowBySlug,
  wifiOf,
} from '../venues/venueData.ts';

import type { Nudge } from '../live/venueEvents.ts';

export type GuestDeps = {
  db: Db;
  guestSecret: string;
  now: () => number;
  /** Opens loyalty tokens (the server's encryption key). Loyalty is off without it. */
  loyaltyKey?: Buffer;
  nudge?: Nudge;
  /** Tests lower the guest caps (src/http/rateLimit.ts). Production uses the defaults. */
  limits?: GuestLimits;
};

const phone = z.string().regex(/^\+233\d{9}$/);
const orderBody = z.object({
  clientOrderId: z.string().uuid(),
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
const quoteBody = z.object({
  mode: z.enum(['whole', 'equal', 'items']),
  parts: z.number().int().min(2).max(20).optional(),
  lineIds: z.array(z.string()).optional(),
  tip: z
    .object({
      percent: z.union([z.literal(0), z.literal(5), z.literal(10), z.literal(15)]).optional(),
      // A typed tip has no share to scale with. GHS 10,000 is the cap (quoteBill).
      customPesewas: z.number().int().min(0).max(MAX_CUSTOM_TIP_PESEWAS).optional(),
    })
    .optional(),
});

/**
 * The guest token from `Authorization: Bearer …`, or 401: guests start one by scanning. A table
 * visit also ends when the owner gives the table a new QR code (src/guest/checkGuest.ts).
 */
export async function guestOf(c: Context, deps: GuestDeps): Promise<GuestClaims> {
  const token = bearerOf(c.req.header('Authorization'));
  const claims = await checkGuest(deps.db, deps.guestSecret, token, deps.now());
  if (!claims)
    throw new Problem(401, 'unauthorized', 'Start again from the venue’s QR code or link.');
  return claims;
}

/** Orders a guest may see: their own, or their table's while it is still open. */
export function canSeeOrder(
  guest: GuestClaims,
  row: { venueId: string; guestSessionId: string | null; tableCode: string | null; status: string },
): boolean {
  if (row.venueId !== guest.venueId) return false;
  if (row.guestSessionId === guest.sid) return true;
  return (
    guest.tableCode !== null &&
    row.tableCode === guest.tableCode &&
    row.status !== 'served' &&
    row.status !== 'cancelled'
  );
}

/** Guest calls (api/openapi.yaml: venues, menu, orders). No personal data in logs. */
export function guestRoutes(deps: GuestDeps) {
  const app = new Hono();
  const { db } = deps;
  const limits = guestOrderLimits(deps);

  app.get('/venues/:slug', async (c) => {
    const row = await venueRowBySlug(db, c.req.param('slug'));
    return jsonWithEtag(c, await publicVenue(db, row, deps.now()));
  });

  app.get('/venues/:slug/menu', async (c) => {
    const row = await venueRowBySlug(db, c.req.param('slug'));
    await releaseExpiredHolds(db, deps.now(), row.id);
    return jsonWithEtag(c, await menuOf(db, row.id, deps.now()));
  });

  app.get('/venues/:slug/wifi', async (c) => {
    const row = await venueRowBySlug(db, c.req.param('slug'));
    // The password isn't public on the web: only guests at a table of this venue get it. A visit
    // from the venue link needs no QR code, so it could come from anywhere.
    const guest = await guestOf(c, deps);
    if (guest.venueId !== row.id || guest.tableCode === null)
      throw new Problem(404, 'not_found', 'No Wi-Fi details here.');
    const wifi = wifiOf(row);
    if (!wifi) throw new Problem(404, 'not_found', 'This venue has no Wi-Fi to share.');
    return c.json(wifi);
  });

  app.get('/venues/:slug/offers', async (c) => {
    const row = await venueRowBySlug(db, c.req.param('slug'));
    return c.json({ items: offersOf(row) });
  });

  app.post('/orders', async (c) => {
    const guest = await guestOf(c, deps);
    const ip = clientIp(c.req.header('x-forwarded-for'));
    limits.countOrder(guest, ip);
    await releaseExpiredHolds(db, deps.now(), guest.venueId);
    const input = await body(c, orderBody);
    if (input.promoCode) limits.checkPromoTries(ip, guest.venueId);
    const row = await venueRowById(db, guest.venueId);
    const [venue, menu, rules] = await Promise.all([
      publicVenue(db, row, deps.now()),
      menuOf(db, row.id, deps.now(), { includeMostOrdered: false }),
      db.select().from(promos).where(eq(promos.venueId, row.id)),
    ]);
    if (venue.published === false)
      throw new Problem(409, 'venue_not_published', "This menu isn't open yet.");
    const rulesNow = rules
      .filter((rule) => !rule.deletedAt)
      .map((rule) => ({
        ...(rule.rule as PromoRule),
        id: rule.id,
        usageCount: rule.usageCount,
        enabled: rule.enabled,
        code: rule.code,
      }));
    let priced: ReturnType<typeof priceOrder>;
    try {
      priced = priceOrder({
        items: menu.items,
        venue,
        promos: rulesNow,
        tax: (row.tax as TaxSetup | null) ?? null,
        body: input,
        tableCode: guest.tableCode,
        now: deps.now(),
      });
    } catch (error) {
      if (error instanceof Problem && error.code === 'promo_not_valid')
        limits.notePromoFail(ip, guest.venueId);
      throw error;
    }
    const loyaltyMemberId = await memberForOrder(
      db,
      deps.loyaltyKey,
      c.req.header('X-Loyalty-Token'),
      row.id,
      deps.now(),
    );
    const existing = await db
      .select({ key: idempotencyKeys.key })
      .from(idempotencyKeys)
      .where(
        and(
          eq(idempotencyKeys.scope, `order:${guest.sid}`),
          eq(idempotencyKeys.key, input.clientOrderId),
        ),
      )
      .limit(1);
    const order = await saveOrder(db, {
      venueId: row.id,
      loyaltyMemberId,
      guestSessionId: guest.sid,
      clientOrderId: input.clientOrderId,
      tableCode: guest.tableCode,
      note: input.note,
      priced,
      now: deps.now(),
      tableOrdersToKitchen: row.tableOrdersToKitchen,
    });
    if (existing.length === 0) {
      const place = order.tableCode
        ? `Table ${order.tableCode}`
        : order.source === 'delivery'
          ? 'Delivery'
          : 'Pickup';
      await recordActivity(deps, {
        venueId: row.id,
        category: 'order',
        action: 'order.placed',
        title: `Order #${order.number} placed · ${place}`,
        detail: `${order.lines.reduce((n, l) => n + l.quantity, 0)} items`,
        actor: GUEST_ACTOR,
        target: { type: 'order', id: order.id },
        amountPesewas: order.totalPesewas,
        tableCode: order.tableCode,
        orderNumber: order.number,
      });
    }
    deps.nudge?.(row.id, ['orders']);
    return c.json(order, 201);
  });

  /** An order this guest may see: their own, or their table's while it is still open. */
  async function visibleOrder(c: Context) {
    const guest = await guestOf(c, deps);
    await releaseExpiredHolds(db, deps.now(), guest.venueId);
    const found = await orderById(db, c.req.param('orderId') ?? '');
    if (!found || !canSeeOrder(guest, found.row))
      throw new Problem(404, 'order_not_found', 'We could not find that order.');
    return found;
  }

  app.get('/orders/:orderId', async (c) => jsonWithEtag(c, (await visibleOrder(c)).order));

  app.post('/orders/:orderId/bill', async (c) => {
    const { order } = await visibleOrder(c);
    if (order.status === 'cancelled')
      throw new Problem(409, 'quote_expired', 'This order was cancelled. Place it again.');
    const input = await body(c, quoteBody);
    // A custom tip arrives as a plain number; the shared rules want it marked as whole pesewas.
    const request = {
      ...input,
      tip: input.tip
        ? {
            ...(input.tip.percent !== undefined ? { percent: input.tip.percent } : {}),
            ...(input.tip.customPesewas !== undefined
              ? { customPesewas: pesewas(input.tip.customPesewas) }
              : {}),
          }
        : undefined,
    };
    const pay = await paymentSettingsOf(db, order.venueId);
    if (!pay.paystack)
      throw new Problem(
        409,
        'online_pay_off',
        'Pay at the counter, or ask your waiter for the bill.',
      );
    return c.json(
      await makeQuote(db, { order, request, feePassing: pay.feePassing, now: deps.now() }),
    );
  });

  return app;
}
