/** Pure maths for the owner charts: a tidy y-axis and a smooth line. */

// Sales overview's y-axis: about five steps, like 0, 10K … 50K on the picture.
const STEPS = 5;

/** A tidy top for a chart's y-axis and the grid lines under it, from 0 up. */
export function niceScale(max: number): { top: number; ticks: number[] } {
  const raw = Math.max(max, 1) / STEPS;
  const power = 10 ** Math.floor(Math.log10(raw));
  const step = ([1, 2, 2.5, 5, 10].find((m) => m * power >= raw) ?? 10) * power;
  const count = Math.max(1, Math.ceil(Math.max(max, 1) / step));
  const ticks = Array.from({ length: count + 1 }, (_, i) => i * step);
  return { top: count * step, ticks };
}

type XY = { x: number; y: number };
const round1 = (n: number) => Math.round(n * 10) / 10;

/**
 * An SVG path through every point as a smooth curve (Catmull-Rom turned into cubic Béziers),
 * for the Performance line. The curve passes through each point, so the peak stays exact.
 */
export function smoothPath(points: readonly XY[]): string {
  const at = (i: number): XY => points[Math.max(0, Math.min(points.length - 1, i))]!;
  if (points.length === 0) return '';
  let d = `M${round1(at(0).x)} ${round1(at(0).y)}`;
  for (let i = 0; i < points.length - 1; i++) {
    const [p0, p1, p2, p3] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    const c1 = { x: p1.x + (p2.x - p0.x) / 6, y: p1.y + (p2.y - p0.y) / 6 };
    const c2 = { x: p2.x - (p3.x - p1.x) / 6, y: p2.y - (p3.y - p1.y) / 6 };
    d += ` C${round1(c1.x)} ${round1(c1.y)} ${round1(c2.x)} ${round1(c2.y)} ${round1(p2.x)} ${round1(p2.y)}`;
  }
  return d;
}

/**
 * Whole percents of the total that always add up to 100 (largest remainder): plain rounding
 * can show 33 + 33 + 33, which reads as a mistake on a donut's legend.
 */
export function shares(values: readonly number[]): number[] {
  const total = values.reduce((a, b) => a + b, 0);
  if (total <= 0) return values.map(() => 0);
  const exact = values.map((v) => (v / total) * 100);
  const left = 100 - exact.reduce((sum, v) => sum + Math.floor(v), 0);
  const order = exact
    .map((v, i) => ({ i, rest: v - Math.floor(v) }))
    .sort((a, b) => b.rest - a.rest)
    .map((o) => o.i);
  return exact.map((v, i) => Math.floor(v) + (order.indexOf(i) < left ? 1 : 0));
}

// Most bars a chart names before it starts skipping labels.
const MAX_LABELS = 12;

/** Name every nth bar, so a chart with many bars (24 hours) never has colliding labels. */
export function labelEvery(count: number): number {
  return count <= MAX_LABELS ? 1 : Math.ceil(count / 8);
}
