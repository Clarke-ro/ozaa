import { foodCardColumns } from './foodCardColumns';

test('as many cards as fit at 190 wide, between 2 and the most allowed', () => {
  expect(foodCardColumns(812, 16)).toBe(4);
  expect(foodCardColumns(1144, 16)).toBe(5);
  expect(foodCardColumns(1320, 16)).toBe(6);
  expect(foodCardColumns(2400, 16)).toBe(6);
  expect(foodCardColumns(2400, 16, 4)).toBe(4);
  expect(foodCardColumns(360, 12)).toBe(2);
});

test('supports custom minWidth, minColumns, and guards non-positive or NaN widths', () => {
  expect(foodCardColumns(0, 12, 4, 136, 1)).toBe(4);
  expect(foodCardColumns(Number.NaN, 12, 4, 136, 1)).toBe(4);
  expect(foodCardColumns(142, 12, 4, 136, 1)).toBe(1);
  expect(foodCardColumns(340, 12, 4, 136, 1)).toBe(2);
  expect(foodCardColumns(490, 12, 4, 136, 1)).toBe(3);
  expect(foodCardColumns(580, 12, 4, 136, 1)).toBe(4);
});
