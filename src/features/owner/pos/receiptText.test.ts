import type { Order } from '@/lib/api/types';
import { receiptText, type ReceiptWords } from './receiptText';

// The words come from the copy file in the app; English here.
const words: ReceiptWords = {
  tin: (tin) => `TIN ${tin}`,
  order: (number, when) => `Order #${number} · ${when}`,
  total: 'Total',
  change: 'Change',
  paidBy: (method) => `Paid by ${method}`,
  footer: 'Thank you. Come again.',
};

const order = {
  number: 31,
  createdAt: '2026-12-02T12:40:00.000Z',
  totalPesewas: 16_000,
  lines: [
    {
      name: 'Jollof & chicken',
      quantity: 2,
      totalPesewas: 13_000,
      modifiers: [{ name: 'Extra spicy' }],
    },
    { name: 'Sobolo', quantity: 2, totalPesewas: 3_000, modifiers: [] },
  ],
  taxes: [],
} as unknown as Order;

test('a plain-text receipt: venue, number, dishes, total, how it was paid, change', () => {
  const text = receiptText({
    venue: "Mama's Kitchen - Osu",
    tin: 'C0012345678',
    order,
    method: 'Cash',
    tenderedPesewas: 20_000,
    currency: 'GHS',
    timeZone: 'Africa/Accra',
    words,
  });
  expect(text.split('\n')).toEqual([
    "Mama's Kitchen - Osu",
    'TIN C0012345678',
    'Order #31 · 2 Dec 2026, 12:40',
    '',
    '2 × Jollof & chicken (Extra spicy)  GH₵130',
    '2 × Sobolo  GH₵30',
    '',
    'Total  GH₵160',
    'Cash  GH₵200',
    'Change  GH₵40',
    '',
    'Thank you. Come again.',
  ]);
});

test('no TIN and no cash lines when not paid in cash', () => {
  const text = receiptText({
    venue: 'Bean There',
    tin: null,
    order,
    method: 'card machine',
    tenderedPesewas: null,
    currency: 'GHS',
    timeZone: 'Africa/Accra',
    words,
  });
  expect(text).not.toMatch(/TIN|Change/);
  expect(text).toMatch(/^Paid by card machine$/im);
});
