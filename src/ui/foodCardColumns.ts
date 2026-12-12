/**
 * The narrowest a dish card gets on a wide screen. Clarke asked for cards "a little more" wide
 * than the first drawing (12 Dec 2026), so a row holds fewer, wider cards.
 */
export const FOOD_CARD_MIN = 190;

/** How many dish cards fit across `width`: at least 2, at most `max`. */
export function foodCardColumns(width: number, gap: number, max = 6): number {
  return Math.min(max, Math.max(2, Math.floor((width + gap) / (FOOD_CARD_MIN + gap))));
}
