import type { MenuItem } from '@/lib/api/types';
import { pesewas } from '@/lib/brand';
import {
  addDish,
  lineCap,
  lineCount,
  lineTotalPesewas,
  MAX_LINE_QTY,
  POS_PHONE_COLUMNS,
  posGridColumns,
  sectionCounts,
  setLineNote,
  setQuantity,
} from './register';

const dish = (
  id: string,
  pricePesewas = 6500,
  groups: MenuItem['modifierGroups'] = [],
  salePricePesewas?: number,
  stockCount?: number,
) =>
  ({
    id,
    name: { en: id },
    pricePesewas,
    salePricePesewas,
    stockCount,
    modifierGroups: groups,
  }) as unknown as MenuItem;

test('tapping a dish adds one; tapping again adds another to the same line', () => {
  const once = addDish([], dish('jollof'));
  expect(once.map((l) => [l.key, l.quantity])).toEqual([['jollof', 1]]);
  const twice = addDish(once, dish('jollof'));
  expect(twice.map((l) => [l.key, l.quantity])).toEqual([['jollof', 2]]);
});

test('addDish and setQuantity cap quantity at MAX_LINE_QTY (50) and stockCount', () => {
  const item = dish('sobolo', 1500);
  let lines = addDish([], item);
  lines = setQuantity(lines, 'sobolo', MAX_LINE_QTY);
  expect(addDish(lines, item)[0]!.quantity).toBe(MAX_LINE_QTY);
  expect(setQuantity(lines, 'sobolo', 99)[0]!.quantity).toBe(MAX_LINE_QTY);

  const limited = dish('kelewelle', 2500, [], undefined, 2);
  expect(lineCap(limited)).toBe(2);
  let stockLines = addDish([], limited);
  stockLines = addDish(stockLines, limited);
  stockLines = addDish(stockLines, limited);
  expect(stockLines[0]!.quantity).toBe(2);
  expect(setQuantity(stockLines, 'kelewelle', 5)[0]!.quantity).toBe(2);
});

test('new dishes go to the end, in the order they were tapped', () => {
  const lines = addDish(addDish([], dish('jollof')), dish('sobolo'));
  expect(lines.map((l) => l.key)).toEqual(['jollof', 'sobolo']);
});

test('− to zero or trash delete takes the line off; + and − change only that line', () => {
  const lines = addDish(addDish([], dish('jollof')), dish('sobolo'));
  expect(setQuantity(lines, 'sobolo', 3).map((l) => l.quantity)).toEqual([1, 3]);
  expect(setQuantity(lines, 'jollof', 0).map((l) => l.key)).toEqual(['sobolo']);
});

test('the count on the phone bar is every portion, not every line', () => {
  const lines = setQuantity(addDish(addDish([], dish('jollof')), dish('sobolo')), 'jollof', 2);
  expect(lineCount(lines)).toBe(3);
});

test('lineTotalPesewas multiplies unit price plus add-ons by quantity', () => {
  const spicyDish = dish(
    'jollof',
    6500,
    [
      {
        id: 'grp_extra',
        name: { en: 'Extras' },
        min: 0,
        max: 2,
        options: [{ id: 'opt_egg', name: { en: 'Egg' }, pricePesewas: 500 }],
      },
    ],
    5500,
  );
  const line = {
    key: 'jollof',
    item: spicyDish,
    quantity: 3,
    picks: { grp_extra: ['opt_egg'] },
  };
  expect(lineTotalPesewas(line)).toBe(pesewas(18_000));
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

test('wide registers fit 1 to 4 dish cards safely without crushing cards or returning NaN', () => {
  expect(posGridColumns(0)).toBe(4);
  expect(posGridColumns(Number.NaN)).toBe(4);
  expect(posGridColumns(142)).toBe(1);
  expect(posGridColumns(340)).toBe(2);
  expect(posGridColumns(490)).toBe(3);
  expect(posGridColumns(580)).toBe(4);
  expect(posGridColumns(980)).toBe(4);
});

test('phones show the dish cards two to a row', () => {
  expect(POS_PHONE_COLUMNS).toBe(2);
});
