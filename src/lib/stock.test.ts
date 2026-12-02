import { applyChange, portionsLeft, stockLevel, takeRecipe } from './stock';

test('level: out at nothing, low at or under the low level, else in stock', () => {
  expect(stockLevel(0, 5)).toBe('out');
  expect(stockLevel(5, 5)).toBe('low');
  expect(stockLevel(3, 5)).toBe('low');
  expect(stockLevel(18, 5)).toBe('in_stock');
  expect(stockLevel(2, null)).toBe('in_stock');
});

test('a delivery adds, waste takes away (never below 0), a count sets the amount', () => {
  expect(applyChange(3, 'delivery', 20)).toBe(23);
  expect(applyChange(3, 'waste', 1)).toBe(2);
  expect(applyChange(3, 'waste', 5)).toBe(0);
  expect(applyChange(3, 'count', 7.5)).toBe(7.5);
});

test('decimals stay exact to the gram: 0.1 + 0.2 is 0.3', () => {
  expect(applyChange(0.1, 'delivery', 0.2)).toBe(0.3);
  expect(applyChange(1, 'waste', 0.75)).toBe(0.25);
});

test('portions left: the whole portions the scarcest ingredient covers, and which it is', () => {
  const onHand = { ing_tilapia: 3, ing_dough: 8, ing_pepper: 3 };
  const recipe = [
    { ingredientId: 'ing_tilapia', amount: 1 },
    { ingredientId: 'ing_dough', amount: 0.25 },
    { ingredientId: 'ing_pepper', amount: 0.05 },
  ];
  expect(portionsLeft(recipe, onHand)).toEqual({
    portions: 3,
    limitingIngredientId: 'ing_tilapia',
  });
});

test('no recipe has no limit; an ingredient that is gone counts as none left', () => {
  expect(portionsLeft([], {})).toBeNull();
  expect(portionsLeft([{ ingredientId: 'ing_gone', amount: 1 }], {})).toEqual({
    portions: 0,
    limitingIngredientId: 'ing_gone',
  });
});

test('selling 2 portions takes the recipe twice, never below 0', () => {
  const after = takeRecipe(
    { ing_tilapia: 3, ing_dough: 0.4 },
    [
      { ingredientId: 'ing_tilapia', amount: 1 },
      { ingredientId: 'ing_dough', amount: 0.25 },
    ],
    2,
  );
  expect(after).toEqual({ ing_tilapia: 1, ing_dough: 0 });
});
