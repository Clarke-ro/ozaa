import type { Theme } from '@/ui/theme';

export type ChartColor = { swatch: string; ink: string };

/**
 * Colours for charts that compare several things at once (a donut's dishes, where orders came
 * from). Clarke, 8 Dec 2026: different colours make charts easier to read. The venue's own colour
 * always leads; the others are fixed so each part keeps its colour from page to page.
 *
 * `swatch` fills the shape. `ink` is the colour for text, and each passes 4.5:1 on the card:
 * on white blue 5.2, teal 5.5, violet 5.7; on the dark card (#1A1A1D) the lighter set below (6.8, 9.3, 6.4).
 * The venue colour uses `theme.ink`, already made readable.
 */
const LIGHT = ['#2563EB', '#0F766E', '#7C3AED'];
const DARK = ['#60A5FA', '#2DD4BF', '#A78BFA'];

export function chartColors(theme: Theme): ChartColor[] {
  const set = theme.scheme === 'dark' ? DARK : LIGHT;
  return [{ swatch: theme.fill, ink: theme.ink }, ...set.map((c) => ({ swatch: c, ink: c }))];
}

/** The last, "everything else" part: light grey, with ordinary grey text. */
export function otherColor(theme: Theme): ChartColor {
  return { swatch: theme.scheme === 'dark' ? '#52525B' : '#D4D4D8', ink: theme.muted };
}
