import { pressKey } from './keypad';

const type = (keys: string) =>
  [...keys].reduce((text, key) => pressKey(text, key === '<' ? 'back' : (key as never)), '');

test('digits build the amount in cedis', () => {
  expect(type('150')).toBe('150');
});

test('one decimal point, and at most two digits after it (pesewas)', () => {
  expect(type('12.5')).toBe('12.5');
  expect(type('12.505')).toBe('12.50');
  expect(type('1..2')).toBe('1.2');
});

test('a point first reads 0.; leading zeros are dropped', () => {
  expect(type('.5')).toBe('0.5');
  expect(type('007')).toBe('7');
});

test('back takes off the last key; on empty it stays empty', () => {
  expect(type('125<')).toBe('12');
  expect(type('<')).toBe('');
});

test('no more than seven digits before the point (GH₵9,999,999)', () => {
  expect(type('123456789')).toBe('1234567');
});
