import type { TaxLine, TaxSetup } from '@/lib/api/types';
import { pesewas, type Pesewas } from '@/lib/brand';
import { taxLines } from '@/lib/tax';

export type SaleTotals = {
  subtotalPesewas: Pesewas;
  discountPesewas: Pesewas;
  afterPromoPesewas: Pesewas;
  tax: { lines: TaxLine[]; addedPesewas: number };
  taxAddedPesewas: Pesewas;
  deliveryFeePesewas: Pesewas;
  totalPesewas: Pesewas;
};

/**
 * Computes the register's live totals in integer pesewas: subtotal, optional promo discount,
 * optional Ghana E-VAT (VAT 15% + NHIL 2.5% + GETFund 2.5% only when the venue has tax enabled),
 * and optional delivery fee. Matches the server's priceOrder() sequence; the server still owns
 * the final total when the order is created.
 */
export function computeSaleTotals({
  subtotalPesewas,
  discountPesewas = pesewas(0),
  deliveryFeePesewas = pesewas(0),
  tax: taxSetup,
}: {
  subtotalPesewas: Pesewas;
  discountPesewas?: Pesewas;
  deliveryFeePesewas?: Pesewas;
  tax?: Pick<TaxSetup, 'enabled' | 'pricesIncludeTax'> | null;
}): SaleTotals {
  const safeSubtotal = Math.max(0, subtotalPesewas);
  const safeDiscount = Math.min(Math.max(0, discountPesewas), safeSubtotal);
  const afterPromo = Math.max(0, safeSubtotal - safeDiscount);
  const tax = taxLines(afterPromo, taxSetup);
  const safeDelivery = Math.max(0, deliveryFeePesewas);

  return {
    subtotalPesewas: pesewas(safeSubtotal),
    discountPesewas: pesewas(safeDiscount),
    afterPromoPesewas: pesewas(afterPromo),
    tax,
    taxAddedPesewas: pesewas(tax.addedPesewas),
    deliveryFeePesewas: pesewas(safeDelivery),
    totalPesewas: pesewas(afterPromo + tax.addedPesewas + safeDelivery),
  };
}
