import { randomUUID } from 'node:crypto';
import { and, asc, eq, inArray } from 'drizzle-orm';
import type { Db } from '../db/client.ts';
import { ingredients, menuItems, recipeLines, stockChanges } from '../db/schema.ts';
import { portionsLeft, stockLevel } from '../shared/stock.ts';
import type { Ingredient, Recipe, RecipeLine } from '../shared/types.ts';

/**
 * Stock on the server (BUILD.md 8.3). Columns hold whole thousandths ("milli"); the API and the
 * shared rules (shared/stock.ts) use plain amounts with up to 3 decimals. Convert only here.
 */
type Conn = Pick<Db, 'select' | 'insert' | 'update'>;
export const toMilli = (amount: number) => Math.round(amount * 1000);
export const fromMilli = (milli: number) => milli / 1000;
type IngredientRow = typeof ingredients.$inferSelect;

/** Each dish's recipe at a venue, in its saved order. */
async function recipesOf(db: Conn, venueId: string): Promise<Map<string, RecipeLine[]>> {
  const rows = await db
    .select()
    .from(recipeLines)
    .where(eq(recipeLines.venueId, venueId))
    .orderBy(asc(recipeLines.position));
  const map = new Map<string, RecipeLine[]>();
  for (const row of rows) {
    const lines = map.get(row.menuItemId) ?? [];
    lines.push({ ingredientId: row.ingredientId, amount: fromMilli(row.amountMilli) });
    map.set(row.menuItemId, lines);
  }
  return map;
}

const onHandMap = (rows: IngredientRow[]) =>
  Object.fromEntries(rows.map((r) => [r.id, fromMilli(r.onHandMilli)]));

/** The ingredients as the app reads them: level, and the dishes whose recipe uses each. */
export async function ingredientsOf(db: Conn, venueId: string): Promise<Ingredient[]> {
  const rows = await db
    .select()
    .from(ingredients)
    .where(eq(ingredients.venueId, venueId))
    .orderBy(asc(ingredients.name));
  const recipes = await recipesOf(db, venueId);
  const names = new Map(
    (
      await db
        .select({ id: menuItems.id, name: menuItems.name })
        .from(menuItems)
        .where(eq(menuItems.venueId, venueId))
    ).map((d) => [d.id, (d.name as { en: string }).en]),
  );
  return rows.map((row) => toIngredient(row, recipes, names));
}

export function toIngredient(
  row: IngredientRow,
  recipes: Map<string, RecipeLine[]>,
  names: Map<string, string>,
): Ingredient {
  const usedIn = [...recipes.entries()]
    .filter(([, lines]) => lines.some((l) => l.ingredientId === row.id))
    .map(([menuItemId]) => ({ menuItemId, name: names.get(menuItemId) ?? '' }));
  const lowAt = row.lowAtMilli === null ? null : fromMilli(row.lowAtMilli);
  return {
    id: row.id,
    name: row.name,
    unit: row.unit,
    onHand: fromMilli(row.onHandMilli),
    lowAt,
    level: stockLevel(fromMilli(row.onHandMilli), lowAt),
    usedIn,
    updatedAt: row.updatedAt.toISOString(),
  };
}

/** One ingredient as the app reads it. */
export async function ingredientOf(
  db: Conn,
  venueId: string,
  id: string,
): Promise<Ingredient | null> {
  return (await ingredientsOf(db, venueId)).find((i) => i.id === id) ?? null;
}

/** A dish's recipe, with the portions the stock covers and what runs out first. */
export async function recipeOf(db: Conn, venueId: string, menuItemId: string): Promise<Recipe> {
  const lines = (await recipesOf(db, venueId)).get(menuItemId) ?? [];
  const rows = await db.select().from(ingredients).where(eq(ingredients.venueId, venueId));
  const left = portionsLeft(lines, onHandMap(rows));
  return {
    menuItemId,
    lines,
    portionsLeft: left?.portions ?? null,
    limitingIngredientId: left?.limitingIngredientId ?? null,
  };
}

/** Dishes whose recipe the stock can't cover one more portion of: they read sold out. */
export async function soldOutByStock(db: Conn, venueId: string): Promise<Set<string>> {
  const recipes = await recipesOf(db, venueId);
  if (recipes.size === 0) return new Set();
  const rows = await db.select().from(ingredients).where(eq(ingredients.venueId, venueId));
  const onHand = onHandMap(rows);
  const out = new Set<string>();
  for (const [id, lines] of recipes)
    if ((portionsLeft(lines, onHand)?.portions ?? 1) < 1) out.add(id);
  return out;
}

/**
 * A saved order uses its dishes' recipes: one "sale" change per ingredient. Never below 0 (the
 * count can be wrong; a paid sale can't wait), and never refused here: the menu already reads
 * sold out before stock runs short. Runs in the order's transaction.
 */
export async function takeStockForOrder(
  tx: Conn,
  input: {
    venueId: string;
    orderId: string;
    orderNumber: number;
    lines: readonly { menuItemId: string; quantity: number }[];
    at: Date;
  },
): Promise<void> {
  const recipes = await recipesOf(tx, input.venueId);
  const used = new Map<string, number>();
  for (const line of input.lines) {
    for (const r of recipes.get(line.menuItemId) ?? [])
      used.set(r.ingredientId, (used.get(r.ingredientId) ?? 0) + toMilli(r.amount) * line.quantity);
  }
  if (used.size === 0) return;
  // Sorted, so two orders at once lock ingredients in the same order and can't deadlock.
  for (const ingredientId of [...used.keys()].sort()) {
    const take = used.get(ingredientId) ?? 0;
    const [row] = await tx
      .select()
      .from(ingredients)
      .where(eq(ingredients.id, ingredientId))
      .for('update');
    if (!row) continue;
    const after = Math.max(0, row.onHandMilli - take);
    await tx
      .update(ingredients)
      .set({ onHandMilli: after, updatedAt: input.at })
      .where(eq(ingredients.id, ingredientId));
    await tx.insert(stockChanges).values({
      id: `chg_${randomUUID().replaceAll('-', '')}`,
      venueId: input.venueId,
      ingredientId,
      kind: 'sale',
      deltaMilli: after - row.onHandMilli,
      onHandAfterMilli: after,
      orderId: input.orderId,
      orderNumber: input.orderNumber,
      createdAt: input.at,
    });
  }
}

/** A cancelled order gives back exactly what its sales took. */
export async function giveBackStockForOrder(tx: Conn, orderId: string, at: Date): Promise<void> {
  const sales = await tx
    .select()
    .from(stockChanges)
    .where(and(eq(stockChanges.orderId, orderId), inArray(stockChanges.kind, ['sale', 'cancel'])));
  const net = new Map<string, { venueId: string; milli: number; number: number | null }>();
  for (const s of sales) {
    const entry = net.get(s.ingredientId) ?? {
      venueId: s.venueId,
      milli: 0,
      number: s.orderNumber,
    };
    entry.milli += s.deltaMilli;
    net.set(s.ingredientId, entry);
  }
  for (const ingredientId of [...net.keys()].sort()) {
    const entry = net.get(ingredientId)!;
    // Already given back (net 0), or nothing was taken.
    if (entry.milli >= 0) continue;
    const [row] = await tx
      .select()
      .from(ingredients)
      .where(eq(ingredients.id, ingredientId))
      .for('update');
    if (!row) continue;
    const after = row.onHandMilli - entry.milli;
    await tx
      .update(ingredients)
      .set({ onHandMilli: after, updatedAt: at })
      .where(eq(ingredients.id, ingredientId));
    await tx.insert(stockChanges).values({
      id: `chg_${randomUUID().replaceAll('-', '')}`,
      venueId: entry.venueId,
      ingredientId,
      kind: 'cancel',
      deltaMilli: -entry.milli,
      onHandAfterMilli: after,
      orderId,
      orderNumber: entry.number,
      createdAt: at,
    });
  }
}
