import { pesewas } from '@/lib/brand';
import { computeSaleTotals } from './saleTotals';

describe('computeSaleTotals', () => {
  test('returns subtotal as total with no tax lines when tax is omitted or disabled', () => {
    const off = computeSaleTotals({
      subtotalPesewas: pesewas(14_500),
      tax: { enabled: false, pricesIncludeTax: true },
    });
    expect(off).toEqual({
      subtotalPesewas: pesewas(14_500),
      discountPesewas: pesewas(0),
      afterPromoPesewas: pesewas(14_500),
      tax: { lines: [], addedPesewas: 0 },
      taxAddedPesewas: pesewas(0),
      deliveryFeePesewas: pesewas(0),
      totalPesewas: pesewas(14_500),
    });

    const missing = computeSaleTotals({ subtotalPesewas: pesewas(6_500) });
    expect(missing.totalPesewas).toBe(pesewas(6_500));
    expect(missing.tax.lines).toEqual([]);
  });

  test('computes Ghana E-VAT (VAT 15%, NHIL 2.5%, GETFund 2.5%) when tax is exclusive', () => {
    const result = computeSaleTotals({
      subtotalPesewas: pesewas(10_000),
      tax: { enabled: true, pricesIncludeTax: false },
    });
    expect(result.tax.lines).toEqual([
      { code: 'vat', label: 'VAT', amountPesewas: 1_500 },
      { code: 'nhil', label: 'NHIL', amountPesewas: 250 },
      { code: 'getfund', label: 'GETFund', amountPesewas: 250 },
    ]);
    expect(result.taxAddedPesewas).toBe(pesewas(2_000));
    expect(result.totalPesewas).toBe(pesewas(12_000));
  });

  test('computes included Ghana E-VAT lines without adding on top when prices include tax', () => {
    const result = computeSaleTotals({
      subtotalPesewas: pesewas(12_000),
      tax: { enabled: true, pricesIncludeTax: true },
    });
    expect(result.tax.lines).toEqual([
      { code: 'vat', label: 'VAT', amountPesewas: 1_500 },
      { code: 'nhil', label: 'NHIL', amountPesewas: 250 },
      { code: 'getfund', label: 'GETFund', amountPesewas: 250 },
    ]);
    expect(result.taxAddedPesewas).toBe(pesewas(0));
    expect(result.totalPesewas).toBe(pesewas(12_000));
  });

  test('applies promo discount before tax, caps discount at subtotal, and adds delivery fee after tax', () => {
    const result = computeSaleTotals({
      subtotalPesewas: pesewas(12_000),
      discountPesewas: pesewas(2_000),
      deliveryFeePesewas: pesewas(1_500),
      tax: { enabled: true, pricesIncludeTax: false },
    });
    expect(result.afterPromoPesewas).toBe(pesewas(10_000));
    expect(result.taxAddedPesewas).toBe(pesewas(2_000));
    expect(result.deliveryFeePesewas).toBe(pesewas(1_500));
    expect(result.totalPesewas).toBe(pesewas(13_500));

    const capped = computeSaleTotals({
      subtotalPesewas: pesewas(1_000),
      discountPesewas: pesewas(5_000),
      deliveryFeePesewas: pesewas(1_500),
      tax: { enabled: true, pricesIncludeTax: false },
    });
    expect(capped.discountPesewas).toBe(pesewas(1_000));
    expect(capped.afterPromoPesewas).toBe(pesewas(0));
    expect(capped.tax.lines).toEqual([]);
    expect(capped.totalPesewas).toBe(pesewas(1_500));
  });
});
