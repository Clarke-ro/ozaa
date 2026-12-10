import type { TFunction } from 'i18next';
import type { Order } from '@/lib/api/types';
import { orderChannel } from '@/lib/channels';
import type { PillTone } from '../../kit';

/** Pill colour for how long a live ticket has waited (tones from ticketAge in desk/ops). */
export const AGE_TONE = { ok: 'neutral', late: 'waiting', very_late: 'error' } as const;

/** The platform an order came from, shown as a tag: null for a table order (its tile says it). */
export type OrderTag = 'online' | 'chowdeck' | 'counter' | null;

/**
 * Where an order goes, in words ("Table 3", "Delivery · Kofi", "Takeaway") and as the short code
 * on its tile ("3", "PU", "TA"), plus the platform it came from as a tag (Clarke, 30 Nov 2026: a
 * tag is seen where a word in the line is skipped). A Chowdeck tag tells staff whose rider
 * collects it; a Counter tag distinguishes walk-in register orders from Online orders.
 */
export function orderPlace(
  order: Order,
  t: TFunction,
): { where: string; tile: string; channel: OrderTag } {
  const kind = orderChannel(order);
  const channel: OrderTag = kind === 'table' ? (order.tableCode ? null : 'counter') : kind;
  if (kind === 'chowdeck') {
    return {
      where: order.contact
        ? t('ownerOrders.source.deliveryFor', { name: order.contact.name })
        : t('ownerOrders.source.delivery'),
      tile: t('ownerOrders.source.chowdeckCode'),
      channel,
    };
  }
  const where = order.tableCode
    ? t('ownerOrders.table', { code: order.tableCode })
    : order.source === 'delivery' || order.source === 'pickup'
      ? order.contact
        ? t(`ownerOrders.source.${order.source}For`, { name: order.contact.name })
        : t(`ownerOrders.source.${order.source}`)
      : t('ownerOrders.takeaway');
  const tile =
    order.tableCode ??
    (order.source === 'delivery'
      ? t('ownerOrders.source.deliveryCode')
      : order.source === 'pickup'
        ? t('ownerOrders.source.pickupCode')
        : t('ownerOrders.takeawayCode'));
  return { where, tile, channel };
}

/** "6 min", "Just now" or "2 h", for how long a live ticket has waited. */
export function waitedLabel(minutes: number, t: TFunction): string {
  if (minutes === 0) return t('ownerOrders.justNow');
  if (minutes < 60) return t('ownerOrders.waited', { count: minutes });
  return t('ownerOrders.waitedHours', { count: Math.floor(minutes / 60) });
}

/** Pill colour for an order's stage, once it has left the live tabs. */
export const STATUS_TONE: Record<Order['status'], PillTone> = {
  received: 'waiting',
  accepted: 'waiting',
  preparing: 'accent',
  ready: 'success',
  served: 'neutral',
  cancelled: 'error',
};

/** Pill colour for how much of an order is paid. */
export const PAID_TONE: Record<Order['paymentStatus'], PillTone> = {
  unpaid: 'neutral',
  part_paid: 'waiting',
  paid: 'success',
  refunded: 'neutral',
};

/** "Paid online", "Paid · Cash" or "Paid · MoMo Prompt", so staff know how the money came in. */
export function paidLabel(order: Order, t: TFunction): string {
  if (order.paymentStatus === 'paid' && order.paymentMethod) {
    if (order.paymentMethod === 'online_momo') {
      return t('ownerOrders.paid.by', { method: t('ownerOrders.method.online_momo') });
    }
    return order.paymentMethod.startsWith('online')
      ? t('ownerOrders.paid.online')
      : t('ownerOrders.paid.by', { method: t(`ownerOrders.method.${order.paymentMethod}`) });
  }
  return t(`ownerOrders.paid.${order.paymentStatus}`);
}

/** Short payment method badge label ("MoMo", "Cash", "Card", "Transfer", "Chowdeck") beside "Paid". */
export function paymentMethodTag(order: Order, t: TFunction): string | null {
  const method = order.paymentMethod;
  if (!method || (order.paymentStatus !== 'paid' && order.paymentStatus !== 'part_paid')) {
    return null;
  }
  return t(`ownerOrders.methodShort.${method}`);
}
