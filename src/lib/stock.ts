import type { components } from './api/schema';

type StockLevel = components['schemas']['StockLevel'];
type RecipeLine = components['schemas']['RecipeLine'];
type StockKind = 'delivery' | 'waste' | 'count';

/**
 * Stock rules (BUILD.md Phase 8), shared by the mock and, later, the server. Amounts can have up
 * to 3 decimals (0.25 kg), so the sums run in whole thousandths: 0.1 + 0.2 must be 0.3.
 */
const toMilli = (n: number) => Math.round(n * 1000);
const fromMilli = (n: number) => n / 1000;

/** Out at nothing left; low at or under the owner's level; otherwise in stock. */
export function stockLevel(onHand: number, lowAt: number | null): StockLevel {
  if (toMilli(onHand) <= 0) return 'out';
  if (lowAt !== null && toMilli(onHand) <= toMilli(lowAt)) return 'low';
  return 'in_stock';
}

/** A delivery adds, waste takes away (never below 0), a count sets what is there. */
export function applyChange(onHand: number, kind: StockKind, amount: number): number {
  if (kind === 'count') return fromMilli(toMilli(amount));
  const delta = kind === 'delivery' ? toMilli(amount) : -toMilli(amount);
  return fromMilli(Math.max(0, toMilli(onHand) + delta));
}

/**
 * Whole portions the stock covers, and the ingredient that runs out first. Null for a dish with
 * no recipe: it isn't tracked, so it never goes sold out from stock.
 */
export function portionsLeft(
  recipe: readonly RecipeLine[],
  onHand: Readonly<Record<string, number>>,
): { portions: number; limitingIngredientId: string } | null {
  let best: { portions: number; limitingIngredientId: string } | null = null;
  for (const line of recipe) {
    const portions = Math.floor(toMilli(onHand[line.ingredientId] ?? 0) / toMilli(line.amount));
    if (!best || portions < best.portions)
      best = { portions, limitingIngredientId: line.ingredientId };
  }
  return best;
}

/** What is left after selling `quantity` portions. Never below 0: stock can be wrong, sales can't wait. */
export function takeRecipe(
  onHand: Readonly<Record<string, number>>,
  recipe: readonly RecipeLine[],
  quantity: number,
): Record<string, number> {
  const next = { ...onHand };
  for (const line of recipe) {
    const left = toMilli(next[line.ingredientId] ?? 0) - toMilli(line.amount) * quantity;
    next[line.ingredientId] = fromMilli(Math.max(0, left));
  }
  return next;
}
