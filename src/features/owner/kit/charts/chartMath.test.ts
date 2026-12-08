import { niceScale, smoothPath } from './chartMath';

describe('niceScale', () => {
  it('rounds the top up to a tidy step, with a tick for each step', () => {
    expect(niceScale(47_000)).toEqual({
      top: 50_000,
      ticks: [0, 10_000, 20_000, 30_000, 40_000, 50_000],
    });
  });
  it('never makes a top of zero, so empty charts still draw', () => {
    expect(niceScale(0).top).toBeGreaterThan(0);
  });
  it('keeps the top at or above the largest value', () => {
    for (const max of [1, 7, 99, 1234, 250_001]) {
      expect(niceScale(max).top).toBeGreaterThanOrEqual(max);
    }
  });
});

describe('smoothPath', () => {
  it('starts at the first point and ends at the last', () => {
    const d = smoothPath([
      { x: 0, y: 10 },
      { x: 5, y: 0 },
      { x: 10, y: 5 },
    ]);
    expect(d.startsWith('M0 10')).toBe(true);
    expect(d.endsWith('10 5')).toBe(true);
  });
  it('draws nothing for no points', () => {
    expect(smoothPath([])).toBe('');
  });
});
