import { foodCardColumns } from './foodCardColumns';

test('as many cards as fit at 190 wide, between 2 and the most allowed', () => {
  expect(foodCardColumns(812, 16)).toBe(4);
  expect(foodCardColumns(1144, 16)).toBe(5);
  expect(foodCardColumns(1320, 16)).toBe(6);
  expect(foodCardColumns(2400, 16)).toBe(6);
  expect(foodCardColumns(2400, 16, 4)).toBe(4);
  expect(foodCardColumns(360, 12)).toBe(2);
});
