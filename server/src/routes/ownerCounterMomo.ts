import { and, eq, isNull } from 'drizzle-orm';
import { Hono } from 'hono';
import { z } from 'zod';
import { recordActivity, staffActor } from '../activity/log.ts';
import { scopedPaymentKey } from '../db/paymentStore.ts';
import { orders, payments as paymentRows, venues } from '../db/schema.ts';
import { body, Problem } from '../http/problem.ts';
import type { Log } from '../log.ts';
import { orderById } from '../orders/orderStore.ts';
import { roleAt, ROLES, signedIn, type OwnerDeps } from '../owner/staff.ts';
import type { PaymentService } from '../payments.ts';

const momoBody = z.object({
  phone: z.string().regex(/^\+233\d{9}$/),
  provider: z.enum(['mtn', 'vod', 'atl']),
});

/**
 * Counter Paystack Mobile Money prompt routes for staff POS (api/openapi.yaml owner-orders).
 * Reuses the venue's own Paystack secret key via PaymentService; Cravins never holds funds.
 */
export function ownerCounterMomoRoutes(deps: OwnerDeps & { payments: PaymentService; log: Log }) {
  const app = new Hono();
  const { db } = deps;

  async function creditCashier(orderId: string, membershipId: string | undefined) {
    if (!membershipId) return;
    await db
      .update(orders)
      .set({ paidByMembershipId: membershipId })
      .where(and(eq(orders.id, orderId), isNull(orders.paidByMembershipId)));
  }

  app.post('/owner/orders/:orderId/momo-prompt', async (c) => {
    const who = await signedIn(c, deps);
    const orderId = c.req.param('orderId');
    const found = await orderById(db, orderId);
    if (!found) throw new Problem(404, 'order_not_found', 'Order not found.');
    const role = roleAt(who, found.row.venueId, ROLES.markPaid);
    const membership = who.memberships.find((m) => m.venueId === found.row.venueId);

    const key = c.req.header('Idempotency-Key');
    if (!key) throw new Problem(400, 'idempotency_key_missing', 'Missing Idempotency-Key.');
    const input = await body(c, momoBody);

    // An idempotent retry on the same order returns the original payment without re-checking order balance.
    const [repeat] = await db
      .select({ reference: paymentRows.reference })
      .from(paymentRows)
      .where(
        and(
          eq(paymentRows.idempotencyKey, scopedPaymentKey(orderId, key)),
          eq(paymentRows.orderId, orderId),
        ),
      );
    const remaining = Math.max(0, found.order.totalPesewas - found.order.paidPesewas);
    if (!repeat) {
      if (found.order.status === 'cancelled') {
        throw new Problem(409, 'order_cancelled', 'This order was cancelled.');
      }
      if (found.order.paymentStatus === 'paid' || remaining <= 0) {
        throw new Problem(409, 'nothing_to_pay', 'This order is already paid.');
      }
    }

    const [venue] = await db
      .select({ slug: venues.slug })
      .from(venues)
      .where(eq(venues.id, found.row.venueId));
    if (!venue) throw new Problem(404, 'venue_not_found', 'Venue not found.');

    const payment = await deps.payments.start(
      {
        charge: {
          orderId,
          venueSlug: venue.slug,
          quoteId: null,
          amountPesewas: remaining,
          tipPesewas: 0,
          feePesewas: 0,
        },
        method: 'momo',
        momo: { phone: input.phone, provider: input.provider },
      },
      key,
    );
    if (!repeat) {
      await recordActivity(deps, {
        venueId: found.row.venueId,
        category: 'payment',
        action:
          payment.status === 'succeeded'
            ? 'payment.counter_momo_paid'
            : 'payment.counter_momo_sent',
        title:
          payment.status === 'succeeded'
            ? `Order #${found.row.number} paid · Counter MoMo`
            : `Counter MoMo prompt sent · Order #${found.row.number}`,
        detail: found.row.tableCode ? `Table ${found.row.tableCode}` : null,
        actor: staffActor(who, role),
        target: { type: 'order', id: found.row.id },
        amountPesewas: payment.amountPesewas,
        tableCode: found.row.tableCode,
        orderNumber: found.row.number,
      });
    }
    if (payment.status === 'succeeded') {
      await creditCashier(orderId, membership?.id);
      deps.nudge?.(found.row.venueId, ['orders']);
    }
    // Privacy (Act 843): never log the customer's phone number.
    deps.log({
      event: 'counter_momo_started',
      reference: payment.reference,
      status: payment.status,
    });
    return c.json(payment, 201);
  });

  app.get('/owner/payments/:reference', async (c) => {
    const who = await signedIn(c, deps);
    const reference = c.req.param('reference');
    const [row] = await db
      .select({ orderId: paymentRows.orderId })
      .from(paymentRows)
      .where(eq(paymentRows.reference, reference));
    const found = row ? await orderById(db, row.orderId) : null;
    if (!found) throw new Problem(404, 'payment_not_found', 'Payment not found.');
    const role = roleAt(who, found.row.venueId, ROLES.markPaid);
    const membership = who.memberships.find((m) => m.venueId === found.row.venueId);
    const wasPaid = found.order.paymentStatus === 'paid';

    const payment = await deps.payments.get(reference);
    if (!payment) throw new Problem(404, 'payment_not_found', 'Payment not found.');
    if (payment.status === 'succeeded') {
      await creditCashier(found.order.id, membership?.id);
      if (!wasPaid) {
        await recordActivity(deps, {
          venueId: found.row.venueId,
          category: 'payment',
          action: 'payment.counter_momo_paid',
          title: `Order #${found.row.number} paid · Counter MoMo`,
          detail: found.row.tableCode ? `Table ${found.row.tableCode}` : null,
          actor: staffActor(who, role),
          target: { type: 'order', id: found.row.id },
          amountPesewas: payment.amountPesewas,
          tableCode: found.row.tableCode,
          orderNumber: found.row.number,
        });
      }
      deps.nudge?.(found.row.venueId, ['orders']);
    }
    return c.json(payment);
  });

  return app;
}
