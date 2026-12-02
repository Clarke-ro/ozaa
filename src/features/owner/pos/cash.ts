import type { Pesewas } from '@/lib/brand';

export type Change = { ok: true; change: number } | { ok: false; short: number };

/** Change to hand back for cash. Too little cash says how much is still owed. */
export function changeFor(totalPesewas: Pesewas, tenderedPesewas: Pesewas): Change {
  const diff = tenderedPesewas - totalPesewas;
  return diff >= 0 ? { ok: true, change: diff } : { ok: false, short: -diff };
}

// Amounts a customer in Ghana usually hands over, from the cedi notes (GH₵10 up to GH₵2,000).
// Above that, steps of GH₵500.
const LADDER = [
  1_000, 2_000, 5_000, 10_000, 20_000, 25_000, 30_000, 40_000, 50_000, 100_000, 200_000,
];
const BIG_STEP = 50_000;

/** Quick buttons for cash: the exact total, then the next three round amounts above it. */
export function quickCash(totalPesewas: Pesewas): number[] {
  const above = LADDER.filter((amount) => amount > totalPesewas);
  let next = Math.max(LADDER[LADDER.length - 1]!, Math.ceil(totalPesewas / BIG_STEP) * BIG_STEP);
  while (above.length < 3) {
    next += BIG_STEP;
    if (next > totalPesewas) above.push(next);
  }
  return [totalPesewas, ...above.slice(0, 3)];
}
