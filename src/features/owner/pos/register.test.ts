import type { MenuItem } from '@/lib/api/types';
import {
  addDish,
  lineCount,
  POS_PHONE_COLUMNS,
  posGridColumns,
  sectionCounts,
  setLineNote,
  setQuantity,
} from './register';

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

test('a note goes on its own dish line, trimmed; an empty note takes it off', () => {
  const lines = addDish(addDish([], dish('jollof')), dish('sobolo'));
  const noted = setLineNote(lines, 'jollof', '  no pepper ');
  expect(noted.map((l) => l.note)).toEqual(['no pepper', undefined]);
  expect(setLineNote(noted, 'jollof', '   ')[0]!.note).toBeUndefined();
});

test('section chips count the dishes staff can see in each section, and All counts them all', () => {
  const items = [
    { ...dish('jollof'), categoryId: 'mains' },
    { ...dish('waakye'), categoryId: 'mains' },
    { ...dish('sobolo'), categoryId: 'drinks' },
  ] as MenuItem[];
  expect(sectionCounts(items)).toEqual({ all: 3, mains: 2, drinks: 1 });
  expect(sectionCounts([])).toEqual({ all: 0 });
});

test('desktop shows 7, 6 or 5 dish columns by sidebar and checkout', () => {
  // Sidebar folded, checkout hidden -> 7; one of them showing -> 6; both showing -> 5.
  expect(posGridColumns(1128, true, false, true)).toBe(7);
  expect(posGridColumns(1128, true, false, false)).toBe(6);
  expect(posGridColumns(900, true, true, true)).toBe(6);
  expect(posGridColumns(744, true, true, false)).toBe(5);
  expect(posGridColumns(0, true, false, true)).toBe(7);
});

test('tablet dish columns still come from the grid width', () => {
  expect(posGridColumns(0, false, false)).toBe(4);
  expect(posGridColumns(0, false, true)).toBe(3);
  expect(posGridColumns(700, false, false)).toBe(4);
  expect(posGridColumns(360, false, true)).toBe(2);
});

test('phones show the dish plates three to a row', () => {
  expect(POS_PHONE_COLUMNS).toBe(3);
});
