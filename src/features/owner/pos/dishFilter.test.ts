import type { MenuItem } from '@/lib/api/types';
import { activeFilterCount, categoryPhoto, filterDishes, NO_FILTER } from './dishFilter';

const NOW = Date.parse('2026-12-08T12:00:00Z');
const dish = (id: string, extra: Partial<MenuItem> = {}) =>
  ({
    id,
    categoryId: 'mains',
    name: { en: id },
    available: true,
    dietary: [],
    photo: null,
    ...extra,
  }) as unknown as MenuItem;

test('no filter keeps every dish', () => {
  const items = [dish('a'), dish('b', { available: false })];
  expect(filterDishes(items, NO_FILTER, NOW).map((d) => d.id)).toEqual(['a', 'b']);
});

test('in stock only drops sold-out dishes', () => {
  const items = [dish('a'), dish('b', { available: false })];
  expect(filterDishes(items, { ...NO_FILTER, inStock: true }, NOW).map((d) => d.id)).toEqual(['a']);
});

test('dietary tags keep dishes that have every tag picked', () => {
  const items = [
    dish('veg', { dietary: ['vegetarian'] }),
    dish('vegSpicy', { dietary: ['vegetarian', 'spicy'] }),
    dish('plain'),
  ];
  const picked = (dietary: MenuItem['dietary']) =>
    filterDishes(items, { ...NO_FILTER, dietary }, NOW).map((d) => d.id);
  expect(picked(['vegetarian'])).toEqual(['veg', 'vegSpicy']);
  expect(picked(['vegetarian', 'spicy'])).toEqual(['vegSpicy']);
});

test('the Filter button counts each thing switched on', () => {
  expect(activeFilterCount(NO_FILTER)).toBe(0);
  expect(activeFilterCount({ inStock: true, dietary: ['vegan', 'halal'] })).toBe(3);
});

test("a category's card shows its first dish that has a photo, or none", () => {
  const photo = { url: 'https://x/jollof.webp' };
  const items = [
    dish('noPhoto'),
    dish('withPhoto', { photo } as Partial<MenuItem>),
    dish('drink', { categoryId: 'drinks' }),
  ];
  expect(categoryPhoto(items, 'mains')?.url).toBe('https://x/jollof.webp');
  expect(categoryPhoto(items, 'drinks')).toBeNull();
  expect(categoryPhoto(items, 'all')?.url).toBe('https://x/jollof.webp');
});
