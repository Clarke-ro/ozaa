/**
 * The narrowest a dish card gets on a wide screen. Clarke asked for cards "a little more" wide
 * than the first drawing (12 Dec 2026), so a row holds fewer, wider cards.
 */
export const FOOD_CARD_MIN = 190;

/**
 * How many dish cards fit across `width`: between `minColumns` and `max`, using `minWidth` per
 * card. Non-positive or non-finite widths fall back to `max` before initial layout completes.
 */
export function foodCardColumns(
  width: number,
  gap: number,
  max = 6,
  minWidth = FOOD_CARD_MIN,
  minColumns = 2,
): number {
  if (!Number.isFinite(width) || width <= 0) return max;
  const fit = Math.floor((width + gap) / (minWidth + gap));
  return Math.min(max, Math.max(minColumns, fit));
}
