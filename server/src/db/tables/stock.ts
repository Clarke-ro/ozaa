import { sql } from 'drizzle-orm';
import { check, index, integer, pgTable, primaryKey, text } from 'drizzle-orm/pg-core';
import { at } from './columns.ts';
import { menuItems } from './menu.ts';
import { venues } from './venues.ts';

/**
 * Stock (BUILD.md Phase 8). Amounts are stored as whole thousandths of the unit ("milli"): 0.25 kg
 * is 250. Integers keep sums exact, as money is kept in pesewas (src/lib/stock.ts does the same).
 */
export const ingredients = pgTable(
  'ingredients',
  {
    id: text('id').primaryKey(),
    venueId: text('venue_id')
      .notNull()
      .references(() => venues.id, { onDelete: 'cascade' }),
    name: text('name').notNull(),
    unit: text('unit', { enum: ['kg', 'g', 'l', 'ml', 'piece'] }).notNull(),
    onHandMilli: integer('on_hand_milli').notNull().default(0),
    // Null: no "running low" warning.
    lowAtMilli: integer('low_at_milli'),
    createdAt: at('created_at').notNull().defaultNow(),
    updatedAt: at('updated_at').notNull().defaultNow(),
  },
  (t) => [
    index('ingredients_venue').on(t.venueId),
    check(
      'ingredients_amounts',
      sql`${t.onHandMilli} >= 0 and (${t.lowAtMilli} is null or ${t.lowAtMilli} >= 0)`,
    ),
  ],
).enableRLS();

/**
 * Every change to what is on hand, with who and why: deliveries, waste and counts by staff;
 * sales and cancels by the server. On hand only changes together with a row here.
 */
export const stockChanges = pgTable(
  'stock_changes',
  {
    id: text('id').primaryKey(),
    venueId: text('venue_id')
      .notNull()
      .references(() => venues.id, { onDelete: 'cascade' }),
    ingredientId: text('ingredient_id')
      .notNull()
      .references(() => ingredients.id, { onDelete: 'cascade' }),
    kind: text('kind', { enum: ['delivery', 'waste', 'count', 'sale', 'cancel'] }).notNull(),
    deltaMilli: integer('delta_milli').notNull(),
    onHandAfterMilli: integer('on_hand_after_milli').notNull(),
    note: text('note'),
    // The staff member's first name when the change was made (StockChange.byName).
    byName: text('by_name'),
    orderId: text('order_id'),
    orderNumber: integer('order_number'),
    createdAt: at('created_at').notNull().defaultNow(),
  },
  (t) => [
    index('stock_changes_ingredient').on(t.ingredientId, t.createdAt),
    // A cancel gives back what that order's sales took.
    index('stock_changes_order').on(t.orderId),
  ],
).enableRLS();

/** One line of a dish's recipe: how much of an ingredient one portion uses. */
export const recipeLines = pgTable(
  'recipe_lines',
  {
    venueId: text('venue_id')
      .notNull()
      .references(() => venues.id, { onDelete: 'cascade' }),
    menuItemId: text('menu_item_id')
      .notNull()
      .references(() => menuItems.id, { onDelete: 'cascade' }),
    ingredientId: text('ingredient_id')
      .notNull()
      .references(() => ingredients.id, { onDelete: 'cascade' }),
    amountMilli: integer('amount_milli').notNull(),
    position: integer('position').notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.menuItemId, t.ingredientId] }),
    index('recipe_lines_venue').on(t.venueId),
    check('recipe_lines_amount', sql`${t.amountMilli} > 0`),
  ],
).enableRLS();
