import { foodCardColumns } from '@/ui/foodCardColumns';
import { tokens } from '@/theme/tokens';

const STUDIO_GAP = 10;
// Compact half-size mini card floor inside the split Menu Studio so cards stay small and the
// preview + customization tools column gets generous space (Clarke, 31 Dec 2026).
const STUDIO_CARD_MIN = 138;

/**
 * Compact dish grid column count on the Owner Menu page:
 * - In the desktop split Menu Studio (`split = true`), fits 3 compact mini cards per row (~145-170 px)
 *   and 4 on very wide shelves (>= 600 px) so cards stay half-size beside the large preview studio.
 * - Outside split mode (phones/tablets), uses standard responsive FoodCard columns.
 */
export function studioGridColumns(width: number, split: boolean): number {
  if (!Number.isFinite(width) || width <= 0) return 2;
  if (split) {
    return foodCardColumns(width, STUDIO_GAP, 4, STUDIO_CARD_MIN, 2);
  }
  return foodCardColumns(width, tokens.space[4]);
}
