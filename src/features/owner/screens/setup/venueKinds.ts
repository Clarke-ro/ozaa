import type { BusinessCategory } from '@/lib/api/types';

/** The kinds of place an owner picks from in Setup, in the order shown (the business categories). */
export const VENUE_KINDS: readonly BusinessCategory[] = [
  'restaurant',
  'chop_bar',
  'cafe',
  'bakery',
  'fast_food',
  'bar',
  'lounge',
  'catering',
];

/** A venue's kind is its business's first category; a new business starts as a restaurant. */
export function kindOf(categories: readonly BusinessCategory[] | undefined): BusinessCategory {
  return categories?.[0] ?? 'restaurant';
}

/** The business's categories with the picked kind first, so it shows first on Google too. */
export function withKind(
  categories: readonly BusinessCategory[] | undefined,
  kind: BusinessCategory,
): BusinessCategory[] {
  return [kind, ...(categories ?? []).filter((c) => c !== kind)];
}
