import { checkDish, menuPlan } from './setupMenu';

describe('checkDish', () => {
  const sections = ['Mains', 'Drinks'];

  test('a name, a price and a picked section make a dish, in pesewas', () => {
    expect(
      checkDish({ name: ' Waakye special ', price: '45', section: 'Mains' }, sections),
    ).toEqual({
      ok: true,
      dish: { name: 'Waakye special', pricePesewas: 4500, section: 'Mains' },
    });
  });

  test('each missing part has its own message', () => {
    expect(checkDish({ name: ' ', price: '45', section: 'Mains' }, sections)).toEqual({
      ok: false,
      field: 'name',
    });
    expect(checkDish({ name: 'Waakye', price: 'abc', section: 'Mains' }, sections)).toEqual({
      ok: false,
      field: 'price',
    });
    expect(checkDish({ name: 'Waakye', price: '45', section: 'Soups' }, sections)).toEqual({
      ok: false,
      field: 'section',
    });
  });
});

describe('menuPlan', () => {
  const existing = [{ id: 'cat_1', name: { en: 'Mains' }, position: 0 }];

  test('creates only the sections the venue does not have yet, after the ones it has', () => {
    const plan = menuPlan(existing as never, ['mains', 'Drinks', 'Desserts'], []);
    expect(plan.sections).toEqual([
      { name: 'Drinks', kind: 'drinks', position: 1 },
      { name: 'Desserts', kind: 'food', position: 2 },
    ]);
  });

  test('a section a dish uses is created even if it was not ticked', () => {
    const plan = menuPlan(
      existing as never,
      [],
      [{ name: 'Sobolo', pricePesewas: 1500, section: 'Drinks' }],
    );
    expect(plan.sections).toEqual([{ name: 'Drinks', kind: 'drinks', position: 1 }]);
    expect(plan.dishes).toEqual([{ name: 'Sobolo', pricePesewas: 1500, section: 'Drinks' }]);
  });

  test('nothing new: nothing to create', () => {
    expect(menuPlan(existing as never, ['Mains'], [])).toEqual({ sections: [], dishes: [] });
  });
});
