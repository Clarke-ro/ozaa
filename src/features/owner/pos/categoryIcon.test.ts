import { categoryIcon } from './categoryIcon';

test('the name picks the icon, whatever its case', () => {
  expect(categoryIcon('Soups', 'food')).toBe('soup');
  expect(categoryIcon('Light soup & fufu', 'food')).toBe('soup');
  expect(categoryIcon('SIDES', 'food')).toBe('side');
  expect(categoryIcon('Grills', 'food')).toBe('grill');
  expect(categoryIcon('Fish & seafood', 'food')).toBe('fish');
  expect(categoryIcon('Desserts', 'food')).toBe('dessert');
  expect(categoryIcon('Breakfast', 'food')).toBe('breakfast');
  expect(categoryIcon('Hot drinks', 'drinks')).toBe('hot');
});

test('a name it does not know falls back to the section kind', () => {
  expect(categoryIcon('Mains', 'food')).toBe('food');
  expect(categoryIcon("Chef's picks", 'food')).toBe('food');
  expect(categoryIcon('Sobolo & more', 'drinks')).toBe('drink');
});
