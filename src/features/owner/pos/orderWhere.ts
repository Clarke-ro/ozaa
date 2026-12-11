import type { OnlineFulfilment } from '@/lib/api/types';
import { parseGhanaPhone } from '@/lib/phone';

/** Explicit order channel chosen at the Register; null until staff pick one. */
export type OrderKind = 'takeaway' | 'table' | 'delivery' | null;

/** Customer details collected in the collapsible delivery panel at the Register. */
export type DeliveryDraft = {
  name: string;
  phone: string;
  address: string;
};

export const EMPTY_DELIVERY: DeliveryDraft = { name: '', phone: '', address: '' };

export type OrderWhereCheck =
  | { ok: true; tableCode: string | null; fulfilment?: OnlineFulfilment }
  | { ok: false; reason: 'pick_type' | 'pick_table' | 'delivery_details' };

/**
 * Validates that staff explicitly picked where a Register order goes (Takeaway, Table, or Delivery)
 * and supplied required table or delivery contact details before charging or sending to the kitchen.
 */
export function validateOrderWhere(
  kind: OrderKind,
  tableCode: string | null,
  delivery: DeliveryDraft,
): OrderWhereCheck {
  if (kind === null) return { ok: false, reason: 'pick_type' };
  if (kind === 'takeaway') return { ok: true, tableCode: null, fulfilment: undefined };
  if (kind === 'table') {
    if (!tableCode) return { ok: false, reason: 'pick_table' };
    return { ok: true, tableCode, fulfilment: undefined };
  }
  const name = delivery.name.trim();
  const parsed = parseGhanaPhone(delivery.phone);
  const address = delivery.address.trim();
  if (!name || !parsed || !address) return { ok: false, reason: 'delivery_details' };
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

/** One-line label for the collapsed delivery details bar inside the checkout card. */
export function deliverySummary(delivery: DeliveryDraft): string | null {
  const parts = [delivery.name.trim(), delivery.address.trim()].filter(Boolean);
  return parts.length > 0 ? parts.join(' · ') : null;
}
