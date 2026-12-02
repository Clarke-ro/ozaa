import { randomUUID } from 'node:crypto';
import { Hono, type Context } from 'hono';
import { and, desc, eq, inArray } from 'drizzle-orm';
import { z } from 'zod';
import type { Db } from '../db/client.ts';
import {
  idempotencyKeys,
  ingredients,
  menuItems,
  recipeLines,
  stockChanges,
} from '../db/schema.ts';
import { body, Problem } from '../http/problem.ts';
import { roleAt, signedIn, type OwnerDeps, type SignedIn } from '../owner/staff.ts';
import { applyChange } from '../shared/stock.ts';
import type { StaffRole, StockChange } from '../shared/types.ts';
import { fromMilli, ingredientOf, ingredientsOf, recipeOf, toMilli } from '../stock/stockStore.ts';
import { venueRowById } from '../venues/venueData.ts';

// Who may do what (api/openapi.yaml owner-stock; Clarke's defaults, 2 Dec 2026).
const READ: StaffRole[] = ['owner', 'manager', 'kitchen'];
const EDIT: StaffRole[] = ['owner', 'manager'];

const amount = z.number().min(0).max(1_000_000).multipleOf(0.001);
const unit = z.enum(['kg', 'g', 'l', 'ml', 'piece']);
const name = z.string().trim().min(1).max(60);
const createBody = z.object({
  name,
  unit,
  onHand: amount.optional(),
  lowAt: amount.nullable().optional(),
});
const patchBody = z
  .object({ name: name.optional(), unit: unit.optional(), lowAt: amount.nullable().optional() })
  .refine((v) => Object.keys(v).length > 0, 'Change at least one thing.');
const changeBody = z.object({
  kind: z.enum(['delivery', 'waste', 'count']),
  amount,
  note: z.string().trim().max(200).optional(),
});
const recipeBody = z.object({
  lines: z
    .array(
      z.object({
        ingredientId: z.string().min(1).max(64),
        amount: z.number().gt(0).max(10_000).multipleOf(0.001),
      }),
    )
    .max(30),
});

/**
 * Stock (BUILD.md 8.3): ingredients, the changes to what is on hand, and each dish's recipe.
 * Owners and managers do everything; the kitchen reads stock and records waste and counts.
 * Sales and cancels change stock from the order path (stock/stockStore.ts), never from here.
 */
export function ownerStockRoutes(deps: OwnerDeps) {
  const app = new Hono();
  const { db } = deps;

  const at = async (c: Context, roles: StaffRole[]) => {
    const venueId = c.req.param('venueId') ?? '';
    const who = await signedIn(c, deps);
    const role = roleAt(who, venueId, roles);
    await venueRowById(db, venueId);
    return { venueId, who, role };
  };
  const ownIngredient = async (venueId: string, id: string) => {
    const [row] = await db
      .select()
      .from(ingredients)
      .where(and(eq(ingredients.id, id), eq(ingredients.venueId, venueId)));
    if (!row) throw new Problem(404, 'not_found', 'That ingredient is gone.');
    return row;
  };
  const ownDish = async (venueId: string, id: string) => {
    const [row] = await db
      .select({ id: menuItems.id })
      .from(menuItems)
      .where(and(eq(menuItems.id, id), eq(menuItems.venueId, venueId)));
    if (!row) throw new Problem(404, 'not_found', 'That dish is gone.');
  };

  app.get('/owner/venues/:venueId/ingredients', async (c) => {
    const { venueId } = await at(c, READ);
    return c.json({ items: await ingredientsOf(db, venueId) });
  });

  app.post('/owner/venues/:venueId/ingredients', async (c) => {
    const { venueId } = await at(c, EDIT);
    const input = await body(c, createBody);
    const id = `ing_${randomUUID().replaceAll('-', '')}`;
    await db.insert(ingredients).values({
      id,
      venueId,
      name: input.name,
      unit: input.unit,
      onHandMilli: toMilli(input.onHand ?? 0),
      lowAtMilli: input.lowAt == null ? null : toMilli(input.lowAt),
    });
    return c.json(await ingredientOf(db, venueId, id), 201);
  });

  app.patch('/owner/venues/:venueId/ingredients/:ingredientId', async (c) => {
    const { venueId } = await at(c, EDIT);
    const row = await ownIngredient(venueId, c.req.param('ingredientId'));
    const input = await body(c, patchBody);
    await db
      .update(ingredients)
      .set({
        ...(input.name !== undefined ? { name: input.name } : {}),
        ...(input.unit !== undefined ? { unit: input.unit } : {}),
        ...(input.lowAt !== undefined
          ? { lowAtMilli: input.lowAt === null ? null : toMilli(input.lowAt) }
          : {}),
        updatedAt: new Date(deps.now()),
      })
      .where(eq(ingredients.id, row.id));
    return c.json(await ingredientOf(db, venueId, row.id));
  });

  // Recipe lines and changes go with it (foreign keys cascade).
  app.delete('/owner/venues/:venueId/ingredients/:ingredientId', async (c) => {
    const { venueId } = await at(c, EDIT);
    await db
      .delete(ingredients)
      .where(
        and(eq(ingredients.id, c.req.param('ingredientId')), eq(ingredients.venueId, venueId)),
      );
    return c.body(null, 204);
  });

  app.get('/owner/venues/:venueId/ingredients/:ingredientId/changes', async (c) => {
    const { venueId } = await at(c, READ);
    const row = await ownIngredient(venueId, c.req.param('ingredientId'));
    const rows = await db
      .select()
      .from(stockChanges)
      .where(eq(stockChanges.ingredientId, row.id))
      .orderBy(desc(stockChanges.createdAt), desc(stockChanges.id))
      .limit(50);
    const items: StockChange[] = rows.map((r) => ({
      id: r.id,
      kind: r.kind,
      delta: fromMilli(r.deltaMilli),
      onHandAfter: fromMilli(r.onHandAfterMilli),
      note: r.note,
      byName: r.byName,
      orderNumber: r.orderNumber,
      createdAt: r.createdAt.toISOString(),
    }));
    return c.json({ items });
  });

  app.post('/owner/venues/:venueId/ingredients/:ingredientId/changes', async (c) => {
    const { venueId, who, role } = await at(c, READ);
    const input = await body(c, changeBody);
    // The kitchen counts and records waste; deliveries are for owners and managers.
    if (input.kind === 'delivery' && !EDIT.includes(role))
      throw new Problem(403, 'forbidden', 'Your role can’t do this here.');
    const row = await ownIngredient(venueId, c.req.param('ingredientId'));
    const key = c.req.header('Idempotency-Key');
    const scope = `stock:${row.id}`;
    await db.transaction(async (tx) => {
      if (key) {
        const [seen] = await tx
          .select()
          .from(idempotencyKeys)
          .where(and(eq(idempotencyKeys.scope, scope), eq(idempotencyKeys.key, key)));
        if (seen) return;
        await tx.insert(idempotencyKeys).values({ scope, key, status: 201, body: {} });
      }
      await recordChange(tx as unknown as Db, {
        venueId,
        ingredientId: row.id,
        kind: input.kind,
        amount: input.amount,
        note: input.note || null,
        who,
        at: new Date(deps.now()),
      });
    });
    return c.json(await ingredientOf(db, venueId, row.id), 201);
  });

  app.get('/owner/venues/:venueId/menu/items/:menuItemId/recipe', async (c) => {
    const { venueId } = await at(c, EDIT);
    await ownDish(venueId, c.req.param('menuItemId'));
    return c.json(await recipeOf(db, venueId, c.req.param('menuItemId')));
  });

  app.put('/owner/venues/:venueId/menu/items/:menuItemId/recipe', async (c) => {
    const { venueId } = await at(c, EDIT);
    const menuItemId = c.req.param('menuItemId');
    await ownDish(venueId, menuItemId);
    const input = await body(c, recipeBody);
    const ids = [...new Set(input.lines.map((l) => l.ingredientId))];
    if (ids.length !== input.lines.length)
      throw new Problem(400, 'validation', 'Each ingredient can be in the recipe once.');
    const known = ids.length
      ? await db
          .select({ id: ingredients.id })
          .from(ingredients)
          .where(and(eq(ingredients.venueId, venueId), inArray(ingredients.id, ids)))
      : [];
    if (known.length !== ids.length)
      throw new Problem(400, 'validation', 'That ingredient isn’t in your stock.');
    await db.transaction(async (tx) => {
      await tx.delete(recipeLines).where(eq(recipeLines.menuItemId, menuItemId));
      if (input.lines.length)
        await tx.insert(recipeLines).values(
          input.lines.map((l, position) => ({
            venueId,
            menuItemId,
            ingredientId: l.ingredientId,
            amountMilli: toMilli(l.amount),
            position,
          })),
        );
    });
    return c.json(await recipeOf(db, venueId, menuItemId));
  });

  return app;
}

/** A staff change: on hand moves and the change is logged with who, together. */
async function recordChange(
  tx: Db,
  input: {
    venueId: string;
    ingredientId: string;
    kind: 'delivery' | 'waste' | 'count';
    amount: number;
    note: string | null;
    who: SignedIn;
    at: Date;
  },
) {
  const [row] = await tx
    .select()
    .from(ingredients)
    .where(eq(ingredients.id, input.ingredientId))
    .for('update');
  if (!row) throw new Problem(404, 'not_found', 'That ingredient is gone.');
  const after = toMilli(applyChange(fromMilli(row.onHandMilli), input.kind, input.amount));
  await tx
    .update(ingredients)
    .set({ onHandMilli: after, updatedAt: input.at })
    .where(eq(ingredients.id, row.id));
  await tx.insert(stockChanges).values({
    id: `chg_${randomUUID().replaceAll('-', '')}`,
    venueId: input.venueId,
    ingredientId: row.id,
    kind: input.kind,
    deltaMilli: after - row.onHandMilli,
    onHandAfterMilli: after,
    note: input.note,
    byName: input.who.user.firstName,
    createdAt: input.at,
  });
}
