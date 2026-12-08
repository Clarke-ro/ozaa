import { paymentShares } from './salesModel';

test('payment shares list every method in canvas order, zeros included, then not paid', () => {
  const rows = paymentShares({
    valuePesewas: 1000,
    payments: {
      unpaidPesewas: 220,
      byMethod: [
        { method: 'cash', orders: 3, pesewas: 560 },
        { method: 'momo_merchant', orders: 1, pesewas: 220 },
      ],
    },
  });
  expect(rows).toEqual([
    { key: 'cash', percent: 56 },
    { key: 'momo_merchant', percent: 22 },
    { key: 'card_machine', percent: 0 },
    { key: 'bank_transfer', percent: 0 },
    { key: 'online_card', percent: 0 },
    { key: 'online_momo', percent: 0 },
    { key: 'chowdeck', percent: 0 },
    { key: 'unpaid', percent: 22 },
  ]);
});
