import { signedInMock } from './testOwner';

async function setUp() {
  const mock = await signedInMock(Date.parse('2026-12-02T12:00:00.000Z'));
  const venue = await mock.api.getVenue('mamas-kitchen');
  return { ...mock, venueId: venue.id };
}

test('ingredients come sorted, with their level and the dishes that use them', async () => {
  const { api, venueId } = await setUp();
  const { items } = await api.ownerListIngredients(venueId);
  expect(items.map((i) => i.name)).toEqual([...items.map((i) => i.name)].sort());
  const tilapia = items.find((i) => i.name === 'Tilapia')!;
  expect(tilapia.level).toBe('low');
  expect(tilapia.usedIn.map((d) => d.name)).toEqual(['Banku & tilapia']);
  expect(items.find((i) => i.name === 'Shito jars')!.level).toBe('out');
});

test('a delivery adds and is logged with who; a count sets the amount', async () => {
  const { api, venueId } = await setUp();
  const after = await api.ownerAddStockChange(venueId, 'ing_tilapia', {
    kind: 'delivery',
    amount: 20,
    note: 'From the cold store',
  });
  expect(after.onHand).toBe(23);
  expect(after.level).toBe('in_stock');
  const { items } = await api.ownerListStockChanges(venueId, 'ing_tilapia');
  expect(items[0]).toMatchObject({ kind: 'delivery', delta: 20, onHandAfter: 23, byName: 'Ama' });
  expect(
    (await api.ownerAddStockChange(venueId, 'ing_tilapia', { kind: 'count', amount: 7 })).onHand,
  ).toBe(7);
});

test('the recipe says how many portions are left and what runs out first', async () => {
  const { api, venueId } = await setUp();
  const recipe = await api.ownerGetRecipe(venueId, 'itm_mamas2');
  expect(recipe).toMatchObject({ portionsLeft: 3, limitingIngredientId: 'ing_tilapia' });
});

test('when the stock can no longer cover a dish, the menu shows it sold out', async () => {
  const { api, venueId } = await setUp();
  await api.ownerAddStockChange(venueId, 'ing_tilapia', { kind: 'waste', amount: 3 });
  const menu = await api.getMenu('mamas-kitchen');
  expect(menu.items.find((d) => d.id === 'itm_mamas2')!.available).toBe(false);
  await api.ownerAddStockChange(venueId, 'ing_tilapia', { kind: 'delivery', amount: 5 });
  const back = await api.getMenu('mamas-kitchen');
  expect(back.items.find((d) => d.id === 'itm_mamas2')!.available).toBe(true);
});

test("a staff order uses up its dishes' recipes", async () => {
  const { api, venueId } = await setUp();
  await api.ownerCreateOrder(
    venueId,
    { clientOrderId: 'c-1', tableCode: null, lines: [{ menuItemId: 'itm_mamas4', quantity: 2 }] },
    { idempotencyKey: 'c-1' },
  );
  const sobolo = (await api.ownerListIngredients(venueId)).items.find(
    (i) => i.id === 'ing_sobolo',
  )!;
  expect(sobolo.onHand).toBe(4);
  const { items } = await api.ownerListStockChanges(venueId, 'ing_sobolo');
  expect(items[0]).toMatchObject({ kind: 'sale', delta: -2 });
});

test('deleting an ingredient takes it off every recipe', async () => {
  const { api, venueId } = await setUp();
  await api.ownerDeleteIngredient(venueId, 'ing_oil');
  const recipe = await api.ownerGetRecipe(venueId, 'itm_mamas0');
  expect(recipe.lines.map((l) => l.ingredientId)).toEqual(['ing_rice', 'ing_chicken']);
});
