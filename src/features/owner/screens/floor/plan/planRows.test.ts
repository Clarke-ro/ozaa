import { planRows } from './planRows';

const t = (code: string, seats: number | null) => ({ code, seats });
const codes = (rows: { code: string }[][]) => rows.map((row) => row.map((item) => item.code));

test('small tables take one spot and wide ones two, four spots a row', () => {
  const rows = planRows([t('1', 10), t('2', 4), t('3', 4), t('4', 4), t('5', 2), t('6', 8)], 4);
  expect(codes(rows)).toEqual([
    ['1', '2', '3'],
    ['4', '5', '6'],
  ]);
});

test('a wide table that does not fit starts the next row', () => {
  const rows = planRows([t('1', 2), t('2', 2), t('3', 2), t('4', 8), t('5', 2)], 4);
  expect(codes(rows)).toEqual([
    ['1', '2', '3'],
    ['4', '5'],
  ]);
});

test('with two spots a row, a wide table has a row to itself', () => {
  expect(codes(planRows([t('1', 2), t('2', 8), t('3', 2)], 2))).toEqual([['1'], ['2'], ['3']]);
});

test('a table with no seat count is drawn small', () => {
  expect(codes(planRows([t('1', null), t('2', null), t('3', null), t('4', null)], 4))).toEqual([
    ['1', '2', '3', '4'],
  ]);
});

test('no tables, no rows', () => {
  expect(planRows([], 4)).toEqual([]);
});
