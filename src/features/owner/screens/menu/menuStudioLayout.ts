import { foodCardColumns } from '@/ui/foodCardColumns';
import { tokens } from '@/theme/tokens';

const STUDIO_GAP = tokens.space[3];
// Compact card floor inside the 2-column Menu Studio so left cards and right preview stay balanced.
const STUDIO_CARD_MIN = 220;

/**
 * Balanced dish grid column count on the Owner Menu page:
 * - In the desktop 2-column Menu Studio (`split = true`), defaults to 2 compact columns so both
 *   the dish grid and the mobile-first live preview share balanced shelf space, expanding to 3
 *   only when the left shelf itself is wide enough (>= 720 px).
 * - Outside split mode (phones/tablets), uses standard responsive FoodCard columns.
 */
export function studioGridColumns(width: number, split: boolean): number {
  if (!Number.isFinite(width) || width <= 0) return 2;
  if (split) {
    return foodCardColumns(width, STUDIO_GAP, 3, STUDIO_CARD_MIN, 2);
  }
  return foodCardColumns(width, tokens.space[4]);
}
