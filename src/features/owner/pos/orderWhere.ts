import type { OnlineFulfilment } from '@/lib/api/types';
import { parseGhanaPhone } from '@/lib/phone';

/** Explicit order channel chosen after Pay; null until staff pick one. */
export type OrderKind = 'takeaway' | 'table' | 'pickup' | 'delivery' | null;

/** Customer details collected for Online pickup (name + phone) or Delivery (+ address). */
export type DeliveryDraft = {
  name: string;
  phone: string;
  address: string;
};

export const EMPTY_DELIVERY: DeliveryDraft = { name: '', phone: '', address: '' };

export type OrderWhereError = 'kind' | 'table' | 'pickup' | 'delivery';

export type OrderWhereCheck =
  | { ok: true; tableCode: string | null; fulfilment?: OnlineFulfilment }
  | { ok: false; reason: OrderWhereError };

/**
 * Validates that staff explicitly picked where a Register order goes (Takeaway, At a table,
 * Online pickup, or Delivery) and supplied required table or Act-843-compliant contact details
 * before advancing to payment or sending to the kitchen.
 */
export function validateOrderWhere(
  kind: OrderKind,
  tableCode: string | null,
  delivery: DeliveryDraft,
): OrderWhereCheck {
  if (kind === null) return { ok: false, reason: 'kind' };
  if (kind === 'takeaway') return { ok: true, tableCode: null, fulfilment: undefined };
  if (kind === 'table') {
    const code = tableCode?.trim();
    if (!code) return { ok: false, reason: 'table' };
    return { ok: true, tableCode: code, fulfilment: undefined };
  }
  const name = delivery.name.trim();
  const parsed = parseGhanaPhone(delivery.phone);
  if (kind === 'pickup') {
    if (!name || !parsed) return { ok: false, reason: 'pickup' };
    return {
      ok: true,
      tableCode: null,
      fulfilment: {
        type: 'pickup',
        contact: { name, phone: parsed.phone },
      },
    };
  }
  const address = delivery.address.trim();
  if (!name || !parsed || !address) return { ok: false, reason: 'delivery' };
  return {
    ok: true,
    tableCode: null,
    fulfilment: {
      type: 'delivery',
      contact: { name, phone: parsed.phone },
      address,
    },
  };
}

/** Compact summary shown in the Checkout Step 2 header pill (e.g. "Table 3" or "Delivery · Kwame"). */
export function orderWhereSummary(
  kind: OrderKind,
  tableCode: string | null,
  delivery: DeliveryDraft,
  labels: {
    takeaway: string;
    pickup: string;
    delivery: string;
    table: (code: string) => string;
  },
): string {
  if (kind === 'takeaway') return labels.takeaway;
  if (kind === 'table') return tableCode ? labels.table(tableCode) : '';
  if (kind === 'pickup') {
    const name = delivery.name.trim();
    return name ? `${labels.pickup} · ${name}` : labels.pickup;
  }
  if (kind === 'delivery') {
    const name = delivery.name.trim();
    return name ? `${labels.delivery} · ${name}` : labels.delivery;
  }
  return '';
}
