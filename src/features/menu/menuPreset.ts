import type { MenuDesignPreset } from '@/lib/api/types';
import { menuColumns } from './guestMenu';

/**
 * How one dish is drawn:
 * - plate: white card, round plate photo (DishCard)
 * - row: list card with the photo on the right (DishRow)
 * - line: words first, small photo (DishLine)
 * - feature: big photo card (DishFeature)
 * - quick: short row with a + button (DishQuick)
 */
export type DishLook = 'plate' | 'row' | 'line' | 'feature' | 'quick';

/**
 * The menu design the owner picked decides list or grid and how each dish looks.
 * Only Studio plate (the default) follows the owner's List or Grid choice, and the online page
 * always shows cards there, as before presets existed.
 */
export function presetLook(
  preset: MenuDesignPreset,
  layout: 'list' | 'grid',
  online: boolean,
): { view: 'list' | 'grid'; look: DishLook } {
  switch (preset) {
    case 'editorial':
      return { view: 'list', look: 'line' };
    case 'quick_order':
      return { view: 'list', look: 'quick' };
    case 'showcase':
      return { view: 'grid', look: 'feature' };
    case 'studio_plate': {
      const view = online ? 'grid' : layout;
      return { view, look: view === 'grid' ? 'plate' : 'row' };
    }
  }
}

/** Showcase cards are big, so fewer fit in a row. Other designs keep the normal grid. */
export function presetColumns(preset: MenuDesignPreset, width: number, store: boolean): number {
  if (preset !== 'showcase') return menuColumns(width, store);
  if (width >= 1100) return 3;
  return width >= 700 ? 2 : 1;
}
