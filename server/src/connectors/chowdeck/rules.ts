import { createHmac, timingSafeEqual } from 'node:crypto';
import { z } from 'zod';
import type { ChannelMenu } from '../../shared/channelMenu.ts';
import { asGhanaPhone, parsePhone } from '../../shared/phone.ts';

/**
 * Chowdeck's side of the connector, as pure rules (docs/connectors-plan.md, Chowdeck's API docs
 * read 2026-12-01). Money is in minor units on both sides, so pesewas pass through unchanged.
 */

/**
 * Chowdeck signs each webhook: `x-chowdeck-signature` is the hex HMAC-SHA256 of the raw body,
 * made with the venue's webhook secret. Compared in constant time, so the check can't be timed.
 */
export function verifyChowdeckSignature(
  rawBody: string,
  signature: string | undefined,
  secret: string,
): boolean {
  if (!signature) return false;
  const expected = Buffer.from(createHmac('sha256', secret).update(rawBody).digest('hex'));
  const given = Buffer.from(signature.trim().toLowerCase());
  return given.length === expected.length && timingSafeEqual(given, expected);
}

/**
 * The body for `POST …/menu/bulk-upload`: the whole channel menu, each dish with its section
 * inline. Chowdeck upserts by our reference and switches off anything we leave out, so dishes
 * hidden from this channel disappear from Chowdeck too.
 */
export function bulkUploadBody(menu: ChannelMenu) {
  const sections = new Map(menu.sections.map((s) => [s.ref, s]));
  return {
    items: menu.dishes.map((dish) => {
      const section = sections.get(dish.sectionRef);
      return {
        reference: dish.ref,
        name: dish.name,
        description: dish.description,
        category: {
          reference: dish.sectionRef,
          name: section?.name ?? '',
          rank: section?.rank ?? 0,
        },
        price: dish.pricePesewas,
        in_stock: dish.inStock,
        rank: dish.rank,
        images: dish.photoUrl ? [{ path: dish.photoUrl }] : [],
      };
    }),
  };
}

// What we read from a webhook's order. Chowdeck sends more; we keep only what the venue needs.
// Email is never read: we don't store it (connectors-plan section 2, Act 843).
const orderSchema = z.object({
  reference: z.string().min(1).max(64),
  status: z.string(),
  created_at: z.string().optional(),
  customer: z
    .object({
      first_name: z.string().nullish(),
      last_name: z.string().nullish(),
      phone: z.string().nullish(),
      country_code: z.string().nullish(),
    })
    .nullish(),
  customer_address: z
    .object({ pretty_name: z.string().nullish(), country: z.string().nullish() })
    .nullish(),
  items: z
    .array(
      z.object({
        name: z.string(),
        reference: z.string(),
        quantity: z.number().int().positive(),
        price_per_quantity: z.number().int().nonnegative(),
      }),
    )
    .min(1),
  vendor_information: z.object({ reference: z.string() }).nullish(),
});

export const webhookSchema = z.object({
  category: z.string(),
  payload: z.object({
    reference: z.string(),
    status: z.string(),
    vendor_information: z.object({ reference: z.string() }).nullish(),
  }),
});

// Chowdeck hasn't said how long it waits before rejecting an unanswered order (plan section 1,
// gap 4). Ten minutes is our guess until they answer; staff see the countdown from it.
const ACCEPT_WINDOW_MS = 10 * 60_000;

export type WebhookOrder = {
  externalRef: string;
  lines: {
    menuItemId: string;
    name: string;
    quantity: number;
    unitPricePesewas: number;
    totalPesewas: number;
  }[];
  subtotalPesewas: number;
  totalPesewas: number;
  contact: { name: string; phone: string } | null;
  deliveryAddress: string | null;
  acceptBy: number;
};

/**
 * A new Chowdeck order as ours. Lines name our dishes by the reference we sent (a size sent as
 * its own dish is `dishId--optionId`), at the price the customer paid on Chowdeck. The venue's
 * share is the food: Chowdeck keeps the delivery fee. Null when it isn't a usable order.
 */
export function orderFromWebhook(payload: unknown, opts: { now: number }): WebhookOrder | null {
  const parsed = orderSchema.safeParse(payload);
  if (!parsed.success) return null;
  const o = parsed.data;
  const lines = o.items.map((item) => ({
    menuItemId: item.reference.split('--')[0] ?? item.reference,
    name: item.name.slice(0, 120),
    quantity: item.quantity,
    unitPricePesewas: item.price_per_quantity,
    totalPesewas: item.price_per_quantity * item.quantity,
  }));
  const subtotal = lines.reduce((sum, line) => sum + line.totalPesewas, 0);
  const name = [o.customer?.first_name, o.customer?.last_name]
    .filter(Boolean)
    .join(' ')
    .trim()
    .slice(0, 60);
  const country = o.customer_address?.country?.toUpperCase() || 'GH';
  const phone = o.customer?.phone ? asGhanaPhone(parsePhone(o.customer.phone, country)) : null;
  const placed = o.created_at ? Date.parse(o.created_at) : NaN;
  return {
    externalRef: o.reference,
    lines,
    subtotalPesewas: subtotal,
    totalPesewas: subtotal,
    contact: name && phone ? { name, phone } : null,
    deliveryAddress: o.customer_address?.pretty_name?.slice(0, 300) || null,
    acceptBy: (Number.isNaN(placed) ? opts.now : placed) + ACCEPT_WINDOW_MS,
  };
}

/**
 * What a later event means for our order (connectors-plan section 4). The rider taking it, or it
 * arriving, means it left the kitchen: served. Chowdeck rejecting it (on its own, after the
 * accept time) means cancelled. Anything else changes nothing on our side.
 */
export function moveFromEvent(category: string, status: string): 'served' | 'cancelled' | null {
  if (['picked', 'in_transit', 'arrived', 'completed', 'success'].includes(status)) return 'served';
  if (
    ['ORDER_PICKED_UP', 'ORDER_ARRIVED_AT_CUSTOMER_LOCATION', 'ORDER_COMPLETE'].includes(category)
  )
    return 'served';
  if (status === 'rejected' || status === 'cancelled') return 'cancelled';
  return null;
}

/** The inbox key: Chowdeck retries a webhook with the same order and event. */
export function eventKey(reference: string, category: string): string {
  return `${reference}:${category}`;
}
