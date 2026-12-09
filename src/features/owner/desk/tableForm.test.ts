import { areasOf, checkTable, tableDraftOf } from './tableForm';

const table = { id: 'tbl_1', code: '1', label: 'Table 1', area: 'Terrace', seats: 4 };

test('a table fills the form; a missing area or seat count is blank', () => {
  expect(tableDraftOf(table)).toEqual({ label: 'Table 1', area: 'Terrace', seats: '4' });
  expect(tableDraftOf({ id: 'tbl_2', code: '2' })).toEqual({
    label: 'Table 2',
    area: '',
    seats: '',
  });
});

test('the form becomes the change to save, trimmed', () => {
  expect(checkTable({ label: ' Window ', area: ' Main Dining ', seats: '6' })).toEqual({
    ok: true,
    patch: { label: 'Window', area: 'Main Dining', seats: 6 },
  });
});

test('a blank area or seat count is saved as not set', () => {
  expect(checkTable({ label: 'Table 1', area: '  ', seats: '' })).toEqual({
    ok: true,
    patch: { label: 'Table 1', area: null, seats: null },
  });
});

test('a table needs a name of up to 30 characters', () => {
  expect(checkTable({ label: ' ', area: '', seats: '' })).toEqual({ ok: false, field: 'label' });
  expect(checkTable({ label: 'x'.repeat(31), area: '', seats: '' })).toEqual({
    ok: false,
    field: 'label',
  });
});

test('an area is up to 30 characters', () => {
  expect(checkTable({ label: 'T', area: 'x'.repeat(31), seats: '' })).toEqual({
    ok: false,
    field: 'area',
  });
});

test('seats are a whole number from 1 to 20', () => {
  for (const seats of ['0', '21', '2.5', 'four']) {
    expect(checkTable({ label: 'T', area: '', seats })).toEqual({ ok: false, field: 'seats' });
  }
  expect(checkTable({ label: 'T', area: '', seats: '20' }).ok).toBe(true);
});

test('areasOf lists each area once, in the order the tables use them', () => {
  expect(
    areasOf([
      { area: 'Main Dining' },
      { area: null },
      { area: 'Terrace' },
      { area: 'Main Dining' },
      {},
      { area: 'Outdoor' },
    ]),
  ).toEqual(['Main Dining', 'Terrace', 'Outdoor']);
});
