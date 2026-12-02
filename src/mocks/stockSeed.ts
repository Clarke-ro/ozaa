import type { RecipeLine, StockChange, StockUnit } from '@/lib/api/types';

export type IngredientRow = {
  id: string;
  name: string;
  unit: StockUnit;
  onHand: number;
  lowAt: number | null;
  updatedAt: string;
};

/** A venue's stock in the mock: ingredients, their change log, and recipes by dish id. */
export type VenueStock = {
  ingredients: IngredientRow[];
  changes: (StockChange & { ingredientId: string })[];
  recipes: Record<string, RecipeLine[]>;
};

/**
 * Mama's Kitchen's sample stock (canvas Stock page): tilapia and sobolo running low, shito out
 * (no dish uses it, so nothing on the demo menu goes sold out by surprise). Other venues start
 * empty, so Stock shows its empty state there.
 */
export function seedStock(now: number): Record<string, VenueStock> {
  const at = new Date(now).toISOString();
  const row = (
    id: string,
    name: string,
    unit: StockUnit,
    onHand: number,
    lowAt: number | null,
  ) => ({
    id,
    name,
    unit,
    onHand,
    lowAt,
    updatedAt: at,
  });
  return {
    ven_mamas: {
      ingredients: [
        row('ing_rice', 'Rice', 'kg', 18, 5),
        row('ing_chicken', 'Chicken', 'piece', 24, 10),
        row('ing_tilapia', 'Tilapia', 'piece', 3, 5),
        row('ing_dough', 'Corn dough', 'kg', 8, 2),
        row('ing_plantain', 'Plantain', 'piece', 30, 10),
        row('ing_beans', 'Beans', 'kg', 4, 3),
        row('ing_sobolo', 'Sobolo bottles', 'piece', 6, 12),
        row('ing_oil', 'Cooking oil', 'l', 9, 2),
        row('ing_shito', 'Shito jars', 'piece', 0, 2),
      ],
      changes: [
        {
          id: 'chg_seed1',
          ingredientId: 'ing_tilapia',
          kind: 'delivery',
          delta: 10,
          onHandAfter: 12,
          note: null,
          byName: 'Kwesi',
          orderNumber: null,
          createdAt: new Date(now - 2 * 86_400_000).toISOString(),
        },
        {
          id: 'chg_seed2',
          ingredientId: 'ing_tilapia',
          kind: 'waste',
          delta: -1,
          onHandAfter: 3,
          note: 'Not fresh',
          byName: 'Ama',
          orderNumber: null,
          createdAt: new Date(now - 3 * 3_600_000).toISOString(),
        },
      ],
      recipes: {
        itm_mamas0: [
          { ingredientId: 'ing_rice', amount: 0.2 },
          { ingredientId: 'ing_chicken', amount: 1 },
          { ingredientId: 'ing_oil', amount: 0.03 },
        ],
        itm_mamas1: [
          { ingredientId: 'ing_rice', amount: 0.15 },
          { ingredientId: 'ing_beans', amount: 0.1 },
        ],
        itm_mamas2: [
          { ingredientId: 'ing_tilapia', amount: 1 },
          { ingredientId: 'ing_dough', amount: 0.25 },
        ],
        itm_mamas3: [
          { ingredientId: 'ing_plantain', amount: 2 },
          { ingredientId: 'ing_oil', amount: 0.05 },
        ],
        itm_mamas4: [{ ingredientId: 'ing_sobolo', amount: 1 }],
      },
    },
  };
}
