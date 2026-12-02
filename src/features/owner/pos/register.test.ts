import type { MenuItem } from '@/lib/api/types';
import { addDish, lineCount, setQuantity } from './register';

const dish = (id: string, groups: MenuItem['modifierGroups'] = []) =>
  ({ id, name: { en: id }, pricePesewas: 6500, modifierGroups: groups }) as unknown as MenuItem;

test('tapping a dish adds one; tapping again adds another to the same line', () => {
  const once = addDish([], dish('jollof'));
  expect(once.map((l) => [l.key, l.quantity])).toEqual([['jollof', 1]]);
  const twice = addDish(once, dish('jollof'));
  expect(twice.map((l) => [l.key, l.quantity])).toEqual([['jollof', 2]]);
});

test('new dishes go to the end, in the order they were tapped', () => {
  const lines = addDish(addDish([], dish('jollof')), dish('sobolo'));
  expect(lines.map((l) => l.key)).toEqual(['jollof', 'sobolo']);
});

test('− to zero takes the line off; + and − change only that line', () => {
  const lines = addDish(addDish([], dish('jollof')), dish('sobolo'));
  expect(setQuantity(lines, 'sobolo', 3).map((l) => l.quantity)).toEqual([1, 3]);
  expect(setQuantity(lines, 'jollof', 0).map((l) => l.key)).toEqual(['sobolo']);
});

test('the count on the phone bar is every portion, not every line', () => {
  const lines = setQuantity(addDish(addDish([], dish('jollof')), dish('sobolo')), 'jollof', 2);
  expect(lineCount(lines)).toBe(3);
});
