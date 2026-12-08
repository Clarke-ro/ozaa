import {
  cancelRate,
  dishParts,
  monthTotals,
  shares,
  weekdayAverages,
  yearWindows,
} from './overviewModel';

describe('monthTotals', () => {
  it('adds each day of the year into its month and skips other years', () => {
    const days = [
      { date: '2026-01-03', pesewas: 100 },
      { date: '2026-01-20', pesewas: 50 },
      { date: '2026-12-01', pesewas: 7 },
      { date: '2025-12-31', pesewas: 999 },
    ];
    const months = monthTotals(days, 2026);
    expect(months).toHaveLength(12);
    expect(months[0]).toBe(150);
    expect(months[11]).toBe(7);
    expect(months.slice(1, 11).every((m) => m === 0)).toBe(true);
  });
});

describe('shares', () => {
  it('gives whole percents that add up to exactly 100', () => {
    const out = shares([1, 1, 1]);
    expect(out.reduce((a, b) => a + b, 0)).toBe(100);
    expect(out).toEqual([34, 33, 33]);
  });
  it('gives zeros when there is nothing', () => {
    expect(shares([0, 0])).toEqual([0, 0]);
  });
});

describe('dishParts', () => {
  const items = [
    { name: 'Jollof', count: 10, pesewas: 4000 },
    { name: 'Waakye', count: 5, pesewas: 3000 },
    { name: 'Kelewele', count: 3, pesewas: 1000 },
  ];
  it('keeps the top dishes by money and puts the rest of the sales under Others', () => {
    const parts = dishParts(items, 10_000, 2);
    expect(parts.map((p) => p.name)).toEqual(['Jollof', 'Waakye', null]);
    expect(parts.map((p) => p.pesewas)).toEqual([4000, 3000, 3000]);
    expect(parts.map((p) => p.percent)).toEqual([40, 30, 30]);
  });
  it('leaves Others out when the top dishes are all the sales', () => {
    expect(dishParts(items, 8000, 4).map((p) => p.name)).toEqual(['Jollof', 'Waakye', 'Kelewele']);
  });
});

describe('yearWindows', () => {
  // 8 Dec 2026, 10:00 in Accra (UTC+0).
  const now = Date.parse('2026-12-08T10:00:00Z');
  it('runs this year from 1 Jan to now, against the same days last year', () => {
    expect(yearWindows(2026, now, 'Africa/Accra')).toEqual({
      current: { since: '2026-01-01T00:00:00.000Z' },
      before: { since: '2025-01-01T00:00:00.000Z', until: '2025-12-08T10:00:00.000Z' },
    });
  });
  it('takes a past year whole, against the whole year before it', () => {
    expect(yearWindows(2025, now, 'Africa/Accra')).toEqual({
      current: { since: '2025-01-01T00:00:00.000Z', until: '2026-01-01T00:00:00.000Z' },
      before: { since: '2024-01-01T00:00:00.000Z', until: '2025-01-01T00:00:00.000Z' },
    });
  });
});

describe('weekdayAverages', () => {
  // 1 Dec 2026 is a Tuesday. 1 to 14 Dec has two of every weekday.
  it('gives the average for each weekday, Monday first, counting quiet days as zero', () => {
    const days = [
      { date: '2026-12-01', pesewas: 1000 }, // Tue
      { date: '2026-12-08', pesewas: 3000 }, // Tue
      { date: '2026-12-05', pesewas: 500 }, // Sat
    ];
    const out = weekdayAverages(days, '2026-12-01', '2026-12-14');
    expect(out).toEqual([0, 2000, 0, 0, 0, 250, 0]);
  });
  it('uses the days it was given when there is no range', () => {
    const out = weekdayAverages([{ date: '2026-12-07', pesewas: 800 }], null, null);
    expect(out[0]).toBe(800);
  });
  it('gives zeros for no days', () => {
    expect(weekdayAverages([], null, null)).toEqual([0, 0, 0, 0, 0, 0, 0]);
  });
});

describe('cancelRate', () => {
  it('is the share of all orders that were cancelled, as a whole percent', () => {
    expect(
      cancelRate({ received: 1, accepted: 0, preparing: 1, ready: 0, served: 6, cancelled: 2 }),
    ).toBe(20);
  });
  it('is zero with no orders', () => {
    expect(
      cancelRate({ received: 0, accepted: 0, preparing: 0, ready: 0, served: 0, cancelled: 0 }),
    ).toBe(0);
  });
});
