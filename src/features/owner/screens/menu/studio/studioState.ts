import type { MenuItem } from '@/lib/api/types';
import { photoBadgeOf } from '@/lib/menuImport/photoStudioRules';

export type StudioFilter = 'all' | 'needs_cutout' | 'cleaned' | 'missing';

export type StudioCounts = {
  all: number;
  needsCutout: number;
  cleaned: number;
  missing: number;
};

/** Computes badge-bucket counts for Photo Studio filter chips. */
export function studioCounts(items: readonly MenuItem[]): StudioCounts {
  let needsCutout = 0;
  let cleaned = 0;
  let missing = 0;
  for (const item of items) {
    const badge = photoBadgeOf(item.photo);
    if (badge === 'original') needsCutout += 1;
    else if (badge === 'missing') missing += 1;
    else cleaned += 1;
  }
  return { all: items.length, needsCutout, cleaned, missing };
}

/** Filters venue dishes for the active Photo Studio tab. */
export function filterStudioDishes(items: readonly MenuItem[], filter: StudioFilter): MenuItem[] {
  if (filter === 'all') return [...items];
  return items.filter((item) => {
    const badge = photoBadgeOf(item.photo);
    if (filter === 'needs_cutout') return badge === 'original';
    if (filter === 'missing') return badge === 'missing';
    return badge === 'cutout' || badge === 'retouched' || badge === 'sample';
  });
}

/** Dish IDs eligible for one-click "Clean all photos" (real photos not yet cut out). */
export function uncleanedRealPhotoIds(items: readonly MenuItem[]): string[] {
  return items.filter((item) => photoBadgeOf(item.photo) === 'original').map((item) => item.id);
}
