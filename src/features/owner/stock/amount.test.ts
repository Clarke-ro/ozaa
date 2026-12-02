import { amountText, parseAmount } from './amount';

test('amounts show up to 3 decimals and drop trailing zeros', () => {
  expect(amountText(18)).toBe('18');
  expect(amountText(0.25)).toBe('0.25');
  expect(amountText(2.5)).toBe('2.5');
  expect(amountText(1234.5)).toBe('1,234.5');
});

test('typed amounts: a plain number with up to 3 decimals, never negative', () => {
  expect(parseAmount('20')).toBe(20);
  expect(parseAmount(' 0.25 ')).toBe(0.25);
  expect(parseAmount('1,5')).toBe(1.5);
  expect(parseAmount('0.0005')).toBeNull();
  expect(parseAmount('-2')).toBeNull();
  expect(parseAmount('two')).toBeNull();
  expect(parseAmount('')).toBeNull();
});
