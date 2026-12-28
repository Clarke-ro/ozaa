import { randomUUID } from 'node:crypto';
import { and, eq, inArray } from 'drizzle-orm';
import { Hono } from 'hono';
import { channelActor, recordActivity } from '../../activity/log.ts';
import type { Db } from '../../db/client.ts';
import { orders } from '../../db/schema.ts';
import type { Log } from '../../log.ts';
import { cancelOrder, saveOrder } from '../../orders/orderStore.ts';
import type { VenueChowdeckStore } from '../../venues/venueChowdeck.ts';
import { recordEvent } from '../inbox.ts';
import {
  eventKey,
  moveFromEvent,
  orderFromWebhook,
  verifyChowdeckSignature,
  webhookSchema,
} from './rules.ts';

import type { Nudge } from '../../live/venueEvents.ts';

type Deps = {
  db: Db;
  chowdeckKeys: VenueChowdeckStore;
  now: () => number;
  log: Log;
  report?: (error: Error) => void;
  nudge?: Nudge;
};

// Staff haven't set a wait yet; this is what Accept sends Chowdeck (jobs.ts uses the same 15).
const PREP_MINUTES = 15;

/**
 * Chowdeck's webhook (docs/connectors-plan.md). The store reference in the body says which venue
 * it is for; the signature is checked with that venue's webhook secret before anything is read
 * further. Each event is noted in the inbox in the same transaction as its effect, so Chowdeck's
 * retries change nothing. Answers 200 quickly for anything we won't act on, so it stops retrying.
 * Logs carry the event's category and what happened, never the customer.
 */
export function chowdeckWebhookRoutes(deps: Deps) {
  const { db, chowdeckKeys, now, log, report, nudge } = deps;
  const app = new Hono();

  app.post('/webhooks/chowdeck', async (c) => {
    const raw = await c.req.text();
    let json: unknown = null;
    try {
      json = JSON.parse(raw);
    } catch {
      // Not JSON: nothing to act on.
    }
    const parsed = webhookSchema.safeParse(json);
    const store = parsed.success ? parsed.data.payload.vendor_information?.reference : undefined;
    if (!parsed.success || !store) {
      log({ event: 'chowdeck_webhook_ignored', reason: 'unreadable' });
      return c.body(null, 200);
    }
    const venues = await chowdeckKeys.webhookSecretsFor(store);
    if (venues.length === 0) {
      log({ event: 'chowdeck_webhook_ignored', reason: 'unknown_store' });
      return c.body(null, 200);
    }
    const signature = c.req.header('x-chowdeck-signature');
    const venue = venues.find((v) => verifyChowdeckSignature(raw, signature, v.secret));
    if (!venue) {
      log({ event: 'chowdeck_webhook_refused' });
      return c.body(null, 401);
    }
    const { category, payload } = parsed.data;
    if (!venue.enabled) {
      log({ event: 'chowdeck_webhook_ignored', reason: 'channel_off', category });
      return c.body(null, 200);
    }

    const result = await db.transaction(async (tx) => {
      const t = tx as unknown as Db;
      const fresh = await recordEvent(t, {
        venueId: venue.venueId,
        channel: 'chowdeck',
        key: eventKey(payload.reference, category),
        now: now(),
      });
      if (!fresh) return 'repeat';
      if (category === 'ORDER_CREATED') return created(t, venue.venueId, json);
      return moved(t, venue.venueId, category, payload.reference, payload.status);
    });
    if (result === 'order_saved' || result === 'served' || result === 'cancelled') {
      await recordActivity(
        { db, now, nudge },
        {
          venueId: venue.venueId,
          category: 'order',
          action:
            result === 'order_saved'
              ? 'order.channel_placed'
              : result === 'served'
                ? 'order.channel_completed'
                : 'order.channel_cancelled',
          title:
            result === 'order_saved'
              ? 'New Chowdeck order received'
              : result === 'served'
                ? 'Chowdeck order completed'
                : 'Chowdeck order cancelled',
          detail: null,
          actor: channelActor('Chowdeck'),
        },
      );
      nudge?.(venue.venueId, ['orders']);
    }
    log({ event: 'chowdeck_webhook', category, result });
    return c.body(null, 200);
  });

  async function created(tx: Db, venueId: string, body: unknown): Promise<string> {
    const order = orderFromWebhook((body as { payload: unknown }).payload, { now: now() });
    if (!order) {
      // Alert ops without any customer details so schema drift never silently drops a paid order.
      report?.(new Error('Unreadable Chowdeck ORDER_CREATED webhook'));
      return 'unreadable_order';
    }
    await saveOrder(tx, {
      venueId,
      // One stream per venue: the reference keeps a retried order from being saved twice.
      guestSessionId: `chowdeck:${venueId}`,
      clientOrderId: order.externalRef,
      tableCode: null,
      now: now(),
      outside: { channel: 'chowdeck', externalRef: order.externalRef, acceptBy: order.acceptBy },
      priced: {
        lines: order.lines.map((line) => ({
          id: `oln_${randomUUID().replaceAll('-', '')}`,
          ...line,
          modifiers: [],
          paid: true,
        })),
        subtotalPesewas: order.subtotalPesewas,
        taxes: [],
        promoDiscounts: [],
        // Chowdeck charges and keeps the delivery fee; the venue's share is the food.
        deliveryFeePesewas: 0,
        totalPesewas: order.totalPesewas,
        source: 'delivery',
        contact: order.contact,
        deliveryAddress: order.deliveryAddress,
        etaMinutes: PREP_MINUTES,
        // Chowdeck sold it already: taking stock now could refuse an order the customer paid for.
        stock: new Map(),
      },
    });
    return 'order_saved';
  }

  async function moved(
    tx: Db,
    venueId: string,
    category: string,
    reference: string,
    status: string,
  ): Promise<string> {
    const next = moveFromEvent(category, status);
    if (!next) return 'no_change';
    const [row] = await tx
      .select()
      .from(orders)
      .where(
        and(
          eq(orders.venueId, venueId),
          eq(orders.channel, 'chowdeck'),
          eq(orders.externalRef, reference),
        ),
      );
    if (!row) return 'unknown_order';
    if (row.status === 'served' || row.status === 'cancelled') return 'already_done';
    // These moves come from Chowdeck, so nothing is queued back to it.
    if (next === 'cancelled') {
      await cancelOrder(tx, {
        id: row.id,
        fromStatus: row.status,
        reason: 'Chowdeck cancelled this order.',
        byMembershipId: null,
        now: now(),
      });
      return 'cancelled';
    }
    const at = new Date(now());
    await tx
      .update(orders)
      .set({
        status: 'served',
        servedAt: at,
        updatedAt: at,
        ...(row.readyAt ? {} : { readyAt: at }),
      })
      .where(
        and(
          eq(orders.id, row.id),
          inArray(orders.status, ['received', 'accepted', 'preparing', 'ready']),
        ),
      );
    return 'served';
  }

  return app;
}
