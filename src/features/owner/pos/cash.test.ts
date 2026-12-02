import { pesewas } from '@/lib/brand';
import { changeFor, quickCash } from './cash';

test('change is what was handed over minus the total, in pesewas', () => {
  expect(changeFor(pesewas(16_000), pesewas(20_000))).toEqual({ ok: true, change: 4_000 });
  expect(changeFor(pesewas(16_000), pesewas(16_000))).toEqual({ ok: true, change: 0 });
});

test('too little cash says how much is still owed', () => {
  expect(changeFor(pesewas(16_000), pesewas(15_000))).toEqual({ ok: false, short: 1_000 });
});

test('quick amounts: exact, then the next three round amounts a customer hands over', () => {
  expect(quickCash(pesewas(16_000))).toEqual([16_000, 20_000, 25_000, 30_000]);
  // A round total has no repeats.
  expect(quickCash(pesewas(20_000))).toEqual([20_000, 25_000, 30_000, 40_000]);
  // Small bills: GH₵20, GH₵50, GH₵100.
  expect(quickCash(pesewas(1_500))).toEqual([1_500, 2_000, 5_000, 10_000]);
});
