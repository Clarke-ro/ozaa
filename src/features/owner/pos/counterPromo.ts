import type { FloorTable, Promo } from '@/lib/api/types';
import { addOnTotal } from '@/lib/dishLogic';
import { unitPrice } from '@/lib/dishRules';
import { bestPromo } from '@/lib/promos';
import type { DraftLine } from '../desk/manualOrder';

const CODE_RE = /^[A-Z0-9]{3,20}$/;

/** Normalizes a cashier-typed promo code to uppercase alphanumeric (matching CreateOrderRequest). */
export function normalizePromoCode(raw: string): string | null {
  const clean = raw.trim().toUpperCase();
  return CODE_RE.test(clean) ? clean : null;
}

export type CounterPromoPreview = {
  subtotalPesewas: number;
  discountPesewas: number;
  totalPesewas: number;
  appliedName: string | null;
  invalidCode: boolean;
};

/**
 * Estimates counter promo discounts using the same `bestPromo` rules the server enforces.
 * The server always computes the final total on POST /owner/venues/{venueId}/orders.
 */
export function previewCounterPromo(
  promos: readonly Promo[],
  draft: readonly DraftLine[],
  code: string | null,
  now: number,
  timeZone: string,
  channel: 'table' | 'online' = 'table',
): CounterPromoPreview {
  const promoLines = draft
    .filter((line) => line.quantity > 0)
    .map((line) => {
      const unit = unitPrice(line.item) + addOnTotal(line.item.modifierGroups, line.picks);
      return {
        menuItemId: line.item.id,
        categoryId: line.item.categoryId ?? null,
        quantity: line.quantity,
        unitPricePesewas: unit,
        totalPesewas: unit * line.quantity,
      };
    });
  const subtotalPesewas = promoLines.reduce((sum, line) => sum + line.totalPesewas, 0);
  if (promoLines.length === 0) {
    return {
      subtotalPesewas: 0,
      discountPesewas: 0,
      totalPesewas: 0,
      appliedName: null,
      invalidCode: false,
    };
  }
  try {
    const applied = bestPromo(promos, { lines: promoLines, channel, code }, now, timeZone);
    const discountPesewas = applied?.pesewas ?? 0;
    return {
      subtotalPesewas,
      discountPesewas,
      totalPesewas: Math.max(0, subtotalPesewas - discountPesewas),
      appliedName: applied?.name ?? null,
      invalidCode: false,
    };
  } catch {
    return {
      subtotalPesewas,
      discountPesewas: 0,
      totalPesewas: subtotalPesewas,
      appliedName: null,
      invalidCode: Boolean(code),
    };
  }
}

/** Returns the unpaid bill amount in pesewas for a table if it currently has an open tab. */
export function openTabPesewasFor(
  floor: readonly FloorTable[],
  tableCode: string | null,
): number | null {
  if (!tableCode) return null;
  const match = floor.find((t) => t.code === tableCode);
  if (!match || !match.billPesewas || match.billPesewas <= 0) return null;
  if (match.paymentStatus === 'paid') return null;
  return match.billPesewas;
}
