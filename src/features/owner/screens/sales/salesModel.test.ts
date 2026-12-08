import { paymentShares, statusCounts } from './salesModel';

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

test('in progress counts every order not yet served or cancelled, accepted ones included', () => {
  const counts = statusCounts({
    received: 1,
    accepted: 2,
    preparing: 3,
    ready: 4,
    served: 10,
    cancelled: 5,
  });
  expect(counts).toEqual({ inProgress: 10, completed: 10, cancelled: 5, all: 25 });
});
