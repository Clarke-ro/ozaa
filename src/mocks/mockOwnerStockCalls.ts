import type { ApiClient } from '@/lib/api/client';
import { ApiError } from '@/lib/api/errors';
import type { Ingredient, Order, Recipe } from '@/lib/api/types';
import { applyChange, portionsLeft, stockLevel, takeRecipe } from '@/lib/stock';
import type { MockContext } from './mockContext';
import { accessOf } from './mockRules';
import type { IngredientRow, VenueStock } from './stockSeed';
import { nextId, venueById } from './world';
import type { World } from './worldTypes';

const empty = (): VenueStock => ({ ingredients: [], changes: [], recipes: {} });
const stockOf = (world: World, venueId: string) => (world.stock[venueId] ??= empty());
const onHandMap = (stock: VenueStock) =>
  Object.fromEntries(stock.ingredients.map((i) => [i.id, i.onHand]));

function toIngredient(world: World, venueId: string, row: IngredientRow): Ingredient {
  const stock = stockOf(world, venueId);
  const menu = world.menus[venueById(world, venueId).slug];
  const usedIn = Object.entries(stock.recipes)
    .filter(([, lines]) => lines.some((l) => l.ingredientId === row.id))
    .map(([menuItemId]) => ({
      menuItemId,
      name: menu?.items.find((d) => d.id === menuItemId)?.name.en ?? '',
    }));
  return { ...row, level: stockLevel(row.onHand, row.lowAt), usedIn };
}

function recipeOf(stock: VenueStock, menuItemId: string): Recipe {
  const lines = stock.recipes[menuItemId] ?? [];
  const left = portionsLeft(lines, onHandMap(stock));
  return {
    menuItemId,
    lines,
    portionsLeft: left?.portions ?? null,
    limitingIngredientId: left?.limitingIngredientId ?? null,
  };
}

/** Dishes whose recipe the stock can't cover one more portion of: they read sold out. */
export function soldOutByStock(world: World, venueId: string): Set<string> {
  const stock = world.stock[venueId];
  if (!stock) return new Set();
  const onHand = onHandMap(stock);
  return new Set(
    Object.entries(stock.recipes)
      .filter(([, lines]) => (portionsLeft(lines, onHand)?.portions ?? 1) < 1)
      .map(([id]) => id),
  );
}

/** A placed order uses its dishes' recipes, as the server will (one "sale" change each). */
export function sellFromStock(
  world: World,
  venueId: string,
  lines: readonly Order['lines'][number][],
  orderNumber: number,
  now: number,
): void {
  const stock = world.stock[venueId];
  if (!stock) return;
  for (const line of lines) {
    const recipe = stock.recipes[line.menuItemId];
    if (!recipe?.length) continue;
    const after = takeRecipe(onHandMap(stock), recipe, line.quantity);
    for (const row of stock.ingredients) {
      const next = after[row.id];
      if (next === undefined || next === row.onHand) continue;
      stock.changes.push({
        id: nextId(world, 'chg'),
        ingredientId: row.id,
        kind: 'sale',
        delta: Math.round((next - row.onHand) * 1000) / 1000,
        onHandAfter: next,
        note: null,
        byName: null,
        orderNumber,
        createdAt: new Date(now).toISOString(),
      });
      row.onHand = next;
      row.updatedAt = new Date(now).toISOString();
    }
  }
}

/** Mock calls: Stock (Phase 8). Same rules as the server will have (src/lib/stock.ts). */
export function mockOwnerStockCalls(ctx: MockContext) {
  const { world, gate, now, tokens } = ctx;
  const find = (venueId: string, id: string) => {
    const row = stockOf(world, venueId).ingredients.find((i) => i.id === id);
    if (!row) throw new ApiError(404, 'not_found', 'That ingredient is gone.');
    return row;
  };
  const staffName = () => {
    const phone = accessOf(world, tokens).phone;
    return (
      world.profiles.get(phone)?.firstName ??
      world.staff.find((person) => person.phone === phone)?.firstName ??
      null
    );
  };

  return {
    async ownerListIngredients(venueId) {
      await gate();
      const rows = [...stockOf(world, venueId).ingredients].sort((a, b) =>
        a.name.localeCompare(b.name),
      );
      return { items: rows.map((row) => toIngredient(world, venueId, row)) };
    },
    async ownerCreateIngredient(venueId, body) {
      await gate();
      const row: IngredientRow = {
        id: nextId(world, 'ing'),
        name: body.name.trim(),
        unit: body.unit,
        onHand: body.onHand ?? 0,
        lowAt: body.lowAt ?? null,
        updatedAt: new Date(now()).toISOString(),
      };
      stockOf(world, venueId).ingredients.push(row);
      return toIngredient(world, venueId, row);
    },
    async ownerUpdateIngredient(venueId, ingredientId, body) {
      await gate();
      const row = find(venueId, ingredientId);
      if (body.name !== undefined) row.name = body.name.trim();
      if (body.unit !== undefined) row.unit = body.unit;
      if (body.lowAt !== undefined) row.lowAt = body.lowAt;
      row.updatedAt = new Date(now()).toISOString();
      return toIngredient(world, venueId, row);
    },
    async ownerDeleteIngredient(venueId, ingredientId) {
      await gate();
      const stock = stockOf(world, venueId);
      stock.ingredients = stock.ingredients.filter((i) => i.id !== ingredientId);
      for (const [dish, lines] of Object.entries(stock.recipes))
        stock.recipes[dish] = lines.filter((l) => l.ingredientId !== ingredientId);
    },
    async ownerListStockChanges(venueId, ingredientId) {
      await gate();
      find(venueId, ingredientId);
      const items = stockOf(world, venueId)
        .changes.filter((c) => c.ingredientId === ingredientId)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
        .slice(0, 50)
        .map(({ ingredientId: _id, ...change }) => change);
      return { items };
    },
    async ownerAddStockChange(venueId, ingredientId, body) {
      await gate();
      const row = find(venueId, ingredientId);
      const after = applyChange(row.onHand, body.kind, body.amount);
      stockOf(world, venueId).changes.push({
        id: nextId(world, 'chg'),
        ingredientId,
        kind: body.kind,
        delta: Math.round((after - row.onHand) * 1000) / 1000,
        onHandAfter: after,
        note: body.note?.trim() || null,
        byName: staffName(),
        orderNumber: null,
        createdAt: new Date(now()).toISOString(),
      });
      row.onHand = after;
      row.updatedAt = new Date(now()).toISOString();
      return toIngredient(world, venueId, row);
    },
    async ownerGetRecipe(venueId, menuItemId) {
      await gate();
      return recipeOf(stockOf(world, venueId), menuItemId);
    },
    async ownerSetRecipe(venueId, menuItemId, body) {
      await gate();
      const stock = stockOf(world, venueId);
      for (const line of body.lines) find(venueId, line.ingredientId);
      stock.recipes[menuItemId] = body.lines;
      return recipeOf(stock, menuItemId);
    },
  } satisfies Partial<ApiClient>;
}
