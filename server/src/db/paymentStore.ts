import { and, asc, eq, gt, inArray, isNull, lte, ne, or, sql } from 'drizzle-orm';
import type { Payment } from '../payments.ts';
import type { Db } from './client.ts';
import { billQuotes, orderLines, orders, payments } from './schema.ts';
import { stampPaidOrder } from '../loyalty/paidOrder.ts';

type Row = typeof payments.$inferSelect;

const iso = (date: Date | null) => (date ? date.toISOString() : null);
const at = (text: string | null | undefined) => (text ? new Date(text) : null);

/** A database row as the contract's Payment. Missing optional fields stay missing, not null. */
function toPayment(row: Row): Payment {
  return {
    id: row.reference,
    reference: row.reference,
    orderId: row.orderId,
    method: row.method,
    ...(row.provider ? { provider: row.provider } : {}),
    amountPesewas: row.amountPesewas,
    tipPesewas: row.tipPesewas,
    feePesewas: row.feePesewas,
    currency: row.currency,
    status: row.status,
    ...(row.displayText ? { displayText: row.displayText } : {}),
    ...(row.authorizationUrl ? { authorizationUrl: row.authorizationUrl } : {}),
    approveBy: iso(row.approveBy),
    ...(row.failureReason ? { failureReason: row.failureReason } : {}),
    createdAt: row.createdAt.toISOString(),
    paidAt: iso(row.paidAt),
    testMode: row.testMode,
  };
}

/** The parts of a payment that change after it starts. */
function changes(payment: Payment) {
  return {
    status: payment.status,
    displayText: payment.displayText ?? null,
    authorizationUrl: payment.authorizationUrl ?? null,
    failureReason: payment.failureReason ?? null,
    paidAt: at(payment.paidAt),
  };
}

/** Scopes a payment Idempotency-Key to its order so colliding keys never cross orders or venues. */
export function scopedPaymentKey(orderId: string, key: string): string {
  return `${orderId}:${key}`;
}

type Tx = Parameters<Parameters<Db['transaction']>[0]>[0];

/** The payment already saved under this (order-scoped) Idempotency-Key, if any. */
async function existingFor(tx: Tx, scopedKey: string, orderId: string): Promise<Payment | null> {
  const [row] = await tx
    .select()
    .from(payments)
    .where(and(eq(payments.idempotencyKey, scopedKey), eq(payments.orderId, orderId)));
  return row ? toPayment(row) : null;
}

/** Payments in Postgres. The payment service holds the rules; this only reads and writes rows. */
export function paymentStore(db: Db) {
  return {
    /**
     * Saves a new payment under the app's Idempotency-Key (scoped to the order), unless that key
     * already has one. The unique key makes Postgres the judge, so two taps at once still make a
     * single payment, while colliding keys on different orders or venues stay isolated.
     *
     * A payment for a bill quote is also refused (nothing saved) when:
     * - `quote_stale`: the order's paid amount moved since the quote was made (another share
     *   landed), so this quote may now charge more than is owed;
     * - `quote_in_use`: the quote already has a payment that hasn't failed.
     * The order row is locked while this is decided, so two claims for one order take turns, and
     * a success being saved for the same order waits too.
     */
    async claim(
      key: string,
      payment: Payment,
      venueSlug: string,
      quoteId: string | null = null,
    ): Promise<
      | { created: boolean; payment: Payment }
      | { refused: 'quote_stale' | 'quote_in_use' }
    > {
      const scoped = scopedPaymentKey(payment.orderId, key);
      return db.transaction(async (tx) => {
        if (quoteId) {
          const [order] = await tx
            .select({ paidPesewas: orders.paidPesewas })
            .from(orders)
            .where(eq(orders.id, payment.orderId))
            .for('update');
          const repeat = await existingFor(tx, scoped, payment.orderId);
          if (repeat) return { created: false, payment: repeat };
          const [quote] = await tx.select().from(billQuotes).where(eq(billQuotes.id, quoteId));
          if (
            quote?.orderPaidPesewas != null &&
            order &&
            order.paidPesewas !== quote.orderPaidPesewas
          ) {
            return { refused: 'quote_stale' as const };
          }
          const [live] = await tx
            .select({ reference: payments.reference })
            .from(payments)
            .where(and(eq(payments.quoteId, quoteId), ne(payments.status, 'failed')))
            .limit(1);
          if (live) return { refused: 'quote_in_use' as const };
        }
        const inserted = await tx
          .insert(payments)
          .values({
            reference: payment.reference,
            idempotencyKey: scoped,
            orderId: payment.orderId,
            venueSlug,
            method: payment.method,
            provider: payment.provider ?? null,
            amountPesewas: payment.amountPesewas,
            tipPesewas: payment.tipPesewas,
            feePesewas: payment.feePesewas,
            quoteId,
            currency: payment.currency,
            approveBy: at(payment.approveBy),
            testMode: payment.testMode,
            createdAt: new Date(payment.createdAt),
            ...changes(payment),
          })
          .onConflictDoNothing({ target: payments.idempotencyKey })
          .returning();
        const row = inserted[0];
        if (row) return { created: true, payment: toPayment(row) };
        const existing = await existingFor(tx, scoped, payment.orderId);
        if (!existing) throw new Error('A claimed payment key had no payment.');
        return { created: false, payment: existing };
      });
    },

    async get(
      reference: string,
    ): Promise<{ payment: Payment; lastAskedAt: number | null; venueSlug: string } | null> {
      const [row] = await db.select().from(payments).where(eq(payments.reference, reference));
      return row
        ? {
            payment: toPayment(row),
            lastAskedAt: row.lastAskedAt?.getTime() ?? null,
            venueSlug: row.venueSlug,
          }
        : null;
    },

    /**
     * Saves a change. The first time a payment becomes succeeded, its bill share is added to the
     * order in the same transaction, and the lines it paid for are marked paid. The update only
     * matches while the row isn't succeeded yet, so a webhook and a verify arriving together
     * can't count the money twice.
     */
    async save(payment: Payment): Promise<void> {
      if (payment.status !== 'succeeded') {
        // Never over a success: a slower answer read before the webhook must not undo it.
        await db
          .update(payments)
          .set(changes(payment))
          .where(and(eq(payments.reference, payment.reference), ne(payments.status, 'succeeded')));
        return;
      }
      await db.transaction(async (tx) => {
        const [row] = await tx
          .update(payments)
          .set(changes(payment))
          .where(and(eq(payments.reference, payment.reference), ne(payments.status, 'succeeded')))
          .returning();
        if (!row) return;

        // Guest bill quotes hold the food share (excluding tip/fee) and optional lineIds.
        // Counter MoMo prompts charge the order directly (quoteId = null), so their food share is
        // amount - tip - fee.
        let sharePesewas = Math.max(0, row.amountPesewas - row.tipPesewas - row.feePesewas);
        let paidLineIds: string[] = [];
        if (row.quoteId) {
          const [quote] = await tx.select().from(billQuotes).where(eq(billQuotes.id, row.quoteId));
          if (!quote) return;
          sharePesewas = quote.sharePesewas;
          if (quote.mode === 'items' && quote.lineIds.length > 0) paidLineIds = quote.lineIds;
        }

        const paidAt = payment.paidAt ? new Date(payment.paidAt) : new Date();
        // Only the food share pays the order: the tip and the passed-on fee never count (BUILD.md).
        const [order] = await tx
          .update(orders)
          .set({
            paidPesewas: sql`least(${orders.totalPesewas}, ${orders.paidPesewas} + ${sharePesewas})`,
            paymentMethod: row.method === 'momo' ? 'online_momo' : 'online_card',
            paidAt: sql`coalesce(${orders.paidAt}, ${paidAt})`,
            updatedAt: new Date(),
          })
          .where(eq(orders.id, row.orderId))
          .returning();
        if (!order) return;
        if (paidLineIds.length > 0) {
          await tx
            .update(orderLines)
            .set({ paid: true })
            .where(and(eq(orderLines.orderId, order.id), inArray(orderLines.id, paidLineIds)));
        }
        if (order.paidPesewas >= order.totalPesewas) {
          await tx.update(orderLines).set({ paid: true }).where(eq(orderLines.orderId, order.id));
          // A fully paid order stamps the guest's loyalty card, in the same transaction.
          await stampPaidOrder(tx, order.id, paidAt.getTime());
        }
      });
    },

    /**
     * Open payments worth asking Paystack about again: started at least `quietMs` ago, not asked
     * in the last `quietMs`, and less than `maxAgeMs` old. Oldest first, at most `limit`.
     */
    async stale(
      now: number,
      { quietMs, maxAgeMs, limit }: { quietMs: number; maxAgeMs: number; limit: number },
    ): Promise<{ payment: Payment; venueSlug: string }[]> {
      const quietSince = new Date(now - quietMs);
      const rows = await db
        .select()
        .from(payments)
        .where(
          and(
            inArray(payments.status, ['pending', 'pay_offline', 'open_url']),
            lte(payments.createdAt, quietSince),
            gt(payments.createdAt, new Date(now - maxAgeMs)),
            or(isNull(payments.lastAskedAt), lte(payments.lastAskedAt, quietSince)),
          ),
        )
        .orderBy(asc(payments.createdAt))
        .limit(limit);
      return rows.map((row) => ({ payment: toPayment(row), venueSlug: row.venueSlug }));
    },

    async asked(reference: string, when: number): Promise<void> {
      await db
        .update(payments)
        .set({ lastAskedAt: new Date(when) })
        .where(eq(payments.reference, reference));
    },

    /**
     * Records a processed Paystack refund on a succeeded payment. Idempotent on webhook retries
     * and clamped to `amount_pesewas` so duplicate deliveries never over-count refunds.
     */
    async recordRefund(reference: string, amountPesewas: number): Promise<boolean> {
      if (amountPesewas <= 0) return false;
      const updated = await db
        .update(payments)
        .set({
          refundedPesewas: sql`least(${payments.amountPesewas}, greatest(${payments.refundedPesewas}, ${amountPesewas}))`,
        })
        .where(and(eq(payments.reference, reference), eq(payments.status, 'succeeded')))
        .returning({ reference: payments.reference });
      return updated.length > 0;
    },
  };
}

export type PaymentStore = ReturnType<typeof paymentStore>;
