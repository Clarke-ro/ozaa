import type { Image, MenuItem } from '@/lib/api/types';
import { isSoldOut } from '@/lib/dishRules';

/** What the register's Filter sheet can narrow the dishes to. */
export type DishFilter = {
  /** Hide dishes that are sold out or snoozed right now. */
  inStock: boolean;
  /** Keep dishes that carry every one of these tags. */
  dietary: MenuItem['dietary'];
};

export const NO_FILTER: DishFilter = { inStock: false, dietary: [] };

/** The dishes left after the filter; the order stays as the menu has it. */
export function filterDishes(
  items: readonly MenuItem[],
  filter: DishFilter,
  /** Milliseconds, as useNow gives it. */
  now: number,
): MenuItem[] {
  return items.filter(
    (item) =>
      (!filter.inStock || !isSoldOut(item, now)) &&
      filter.dietary.every((tag) => (item.dietary ?? []).includes(tag)),
  );
}

/** The number on the Filter button: one for "in stock", one per dietary tag. */
export function activeFilterCount(filter: DishFilter): number {
  return (filter.inStock ? 1 : 0) + filter.dietary.length;
}

/**
 * The picture on a category card. Categories have no photo of their own, so it is the first dish
 * in that category with one (`all` looks at every dish). Null shows an icon instead.
 */
export function categoryPhoto(items: readonly MenuItem[], categoryId: string): Image | null {
  const found = items.find(
    (item) => item.photo && (categoryId === 'all' || item.categoryId === categoryId),
  );
  return found?.photo ?? null;
}
