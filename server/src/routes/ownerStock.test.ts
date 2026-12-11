import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { expectContract } from '../contract/contract.ts';
import { as, KITCHEN, OWNER, ownerSetup } from './ownerTestSetup.ts';
import { scanOf } from './testHelpers.ts';

const owner = as('user_owner', OWNER);
const kitchen = as('usr_kitchen', KITCHEN);

// Stock (BUILD.md 8.3): ingredients, changes and recipes, with sales using recipes.
async function setUp() {
  const world = await ownerSetup();
  const { call, mamas } = world;
  const menu = (await call('GET', '/venues/mamas-kitchen/menu')).json;
  const dish = menu.items.find(
    (i: { available: boolean; hidden?: boolean }) => i.available && !i.hidden,
  );
  const base = `/owner/venues/${mamas}/ingredients`;
  const add = async (name: string, onHand: number, lowAt: number | null = null) =>
    (await call('POST', base, { name, unit: 'piece', onHand, lowAt }, owner)).json;
  const guest = async () => {
    const token = (
      await call('POST', '/guest-sessions', await scanOf(world.db, 'mamas-kitchen', '3'))
    ).json.guestToken;
    return { Authorization: `Bearer ${token}` };
  };
  return {
    ...world,
    dish,
    base,
    add,
    guest,
    recipe: `/owner/venues/${mamas}/menu/items/${dish.id}/recipe`,
  };
}

test('ingredients: add, list with level, edit, delete', async () => {
  const { call, base } = await setUp();
  const made = await call(
    'POST',
    base,
    { name: 'Tilapia', unit: 'piece', onHand: 3, lowAt: 5 },
    owner,
  );
  assert.equal(made.status, 201);
  expectContract('ownerCreateIngredient', 201, made.json);
  assert.equal(made.json.level, 'low');
  const list = await call('GET', base, undefined, owner);
  expectContract('ownerListIngredients', 200, list.json);
  assert.deepEqual(
    list.json.items.map((i: { name: string }) => i.name),
    ['Tilapia'],
  );
  const edited = await call('PATCH', `${base}/${made.json.id}`, { lowAt: 2 }, owner);
  expectContract('ownerUpdateIngredient', 200, edited.json);
  assert.equal(edited.json.level, 'in_stock');
  const gone = await call('DELETE', `${base}/${made.json.id}`, undefined, owner);
  assert.equal(gone.status, 204);
  expectContract('ownerDeleteIngredient', 204, gone.text);
  assert.deepEqual((await call('GET', base, undefined, owner)).json.items, []);
});

test('changes: a delivery adds, a count sets, each logged with who; amounts stay exact', async () => {
  const { call, base, add, tick } = await setUp();
  const rice = await add('Rice', 0.1);
  const key = randomUUID();
  const delivered = await call(
    'POST',
    `${base}/${rice.id}/changes`,
    { kind: 'delivery', amount: 0.2, note: 'Market' },
    { ...owner, 'Idempotency-Key': key },
  );
  assert.equal(delivered.status, 201);
  expectContract('ownerAddStockChange', 201, delivered.json);
  assert.equal(delivered.json.onHand, 0.3);
  // The same key again changes nothing.
  const again = await call(
    'POST',
    `${base}/${rice.id}/changes`,
    { kind: 'delivery', amount: 0.2 },
    { ...owner, 'Idempotency-Key': key },
  );
  assert.equal(again.json.onHand, 0.3);
  tick(60_000);
  await call('POST', `${base}/${rice.id}/changes`, { kind: 'count', amount: 7 }, owner);
  const log = await call('GET', `${base}/${rice.id}/changes`, undefined, owner);
  expectContract('ownerListStockChanges', 200, log.json);
  assert.deepEqual(
    log.json.items.map((c: { kind: string; delta: number; byName: string }) => [
      c.kind,
      c.delta,
      c.byName,
    ]),
    [
      ['count', 6.7, 'Ama'],
      ['delivery', 0.2, 'Ama'],
    ],
  );
});

test('the kitchen records waste and counts, not deliveries, and edits nothing', async () => {
  const { call, base, add } = await setUp();
  const fish = await add('Tilapia', 5);
  assert.equal(
    (await call('POST', `${base}/${fish.id}/changes`, { kind: 'waste', amount: 1 }, kitchen))
      .status,
    201,
  );
  assert.equal(
    (await call('POST', `${base}/${fish.id}/changes`, { kind: 'delivery', amount: 1 }, kitchen))
      .status,
    403,
  );
  assert.equal((await call('POST', base, { name: 'X', unit: 'kg' }, kitchen)).status, 403);
  assert.equal((await call('GET', base, undefined, kitchen)).status, 200);
});

test('a recipe: portions left and what runs out first; unknown ingredients are refused', async () => {
  const { call, add, recipe } = await setUp();
  const fish = await add('Tilapia', 3);
  const dough = await add('Corn dough', 8);
  const set = await call(
    'PUT',
    recipe,
    {
      lines: [
        { ingredientId: fish.id, amount: 1 },
        { ingredientId: dough.id, amount: 0.25 },
      ],
    },
    owner,
  );
  expectContract('ownerSetRecipe', 200, set.json);
  assert.deepEqual([set.json.portionsLeft, set.json.limitingIngredientId], [3, fish.id]);
  const read = await call('GET', recipe, undefined, owner);
  expectContract('ownerGetRecipe', 200, read.json);
  assert.equal(read.json.lines.length, 2);
  const bad = await call(
    'PUT',
    recipe,
    { lines: [{ ingredientId: 'ing_nope', amount: 1 }] },
    owner,
  );
  assert.equal(bad.status, 400);
});

test('a sale uses the recipe, a cancel gives it back, and no stock means sold out', async () => {
  const { call, add, recipe, guest, dish, base, mamas } = await setUp();
  const fish = await add('Tilapia', 2);
  await call('PUT', recipe, { lines: [{ ingredientId: fish.id, amount: 1 }] }, owner);
  const placed = await call(
    'POST',
    '/orders',
    { clientOrderId: randomUUID(), lines: [{ menuItemId: dish.id, quantity: 2 }] },
    await guest(),
  );
  assert.equal(placed.status, 201);
  const after = (await call('GET', base, undefined, owner)).json.items[0];
  assert.equal(after.onHand, 0);
  const log = (await call('GET', `${base}/${fish.id}/changes`, undefined, owner)).json.items[0];
  assert.deepEqual([log.kind, log.delta, log.orderNumber], ['sale', -2, placed.json.number]);

  const menu = (await call('GET', '/venues/mamas-kitchen/menu')).json;
  assert.equal(menu.items.find((i: { id: string }) => i.id === dish.id).available, false);
  const refused = await call(
    'POST',
    '/orders',
    { clientOrderId: randomUUID(), lines: [{ menuItemId: dish.id, quantity: 1 }] },
    await guest(),
  );
  assert.equal(refused.json.code, 'item_sold_out');

  await call('PUT', `/owner/orders/${placed.json.id}/status`, { status: 'cancelled' }, owner);
  const back = (await call('GET', base, undefined, owner)).json.items[0];
  assert.equal(back.onHand, 2);
  assert.equal(
    (await call('GET', '/venues/mamas-kitchen/menu')).json.items.find(
      (i: { id: string }) => i.id === dish.id,
    ).available,
    true,
  );
  void mamas;
});

test('deleting an ingredient takes it off recipes', async () => {
  const { call, add, recipe, base } = await setUp();
  const fish = await add('Tilapia', 3);
  await call('PUT', recipe, { lines: [{ ingredientId: fish.id, amount: 1 }] }, owner);
  await call('DELETE', `${base}/${fish.id}`, undefined, owner);
  const read = (await call('GET', recipe, undefined, owner)).json;
  assert.deepEqual([read.lines, read.portionsLeft], [[], null]);
});
