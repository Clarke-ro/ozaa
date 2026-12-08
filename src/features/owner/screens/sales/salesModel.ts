import type { SalesReport } from '@/lib/api/types';

const pct = (part: number, whole: number) => (whole > 0 ? Math.round((part / whole) * 100) : 0);

// The canvas order: in person first, then online, then what is still owed.
const METHODS = [
  'cash',
  'momo_merchant',
  'card_machine',
  'bank_transfer',
  'online_card',
  'online_momo',
  'chowdeck',
] as const;

/** Every payment method's share of order value in a fixed order (zeros included), then not paid. */
export function paymentShares(
  r: Pick<SalesReport, 'valuePesewas'> & {
    payments: Pick<SalesReport['payments'], 'byMethod' | 'unpaidPesewas'>;
  },
): { key: string; percent: number }[] {
  const by = new Map((r.payments.byMethod ?? []).map((m) => [m.method, m.pesewas]));
  return [
    ...METHODS.map((key) => ({ key, percent: pct(by.get(key) ?? 0, r.valuePesewas) })),
    { key: 'unpaid', percent: pct(r.payments.unpaidPesewas, r.valuePesewas) },
  ];
}
