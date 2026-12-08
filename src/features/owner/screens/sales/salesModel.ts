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

/**
 * Order status in three groups. In progress is every order still open: new, accepted, cooking
 * or ready. Accepted used to be left out, so an accepted order showed in no group at all.
 */
export function statusCounts(s: SalesReport['byStatus']): {
  inProgress: number;
  completed: number;
  cancelled: number;
  all: number;
} {
  const inProgress = s.received + s.accepted + s.preparing + s.ready;
  return {
    inProgress,
    completed: s.served,
    cancelled: s.cancelled,
    all: inProgress + s.served + s.cancelled,
  };
}
