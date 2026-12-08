import { mergeActivity } from './activityModel';

describe('mergeActivity', () => {
  const orders = [
    {
      id: 'o1',
      number: 12,
      totalPesewas: 5000,
      status: 'served',
      createdAt: '2026-12-08T09:00:00Z',
    },
    {
      id: 'o2',
      number: 13,
      totalPesewas: 900,
      status: 'cancelled',
      createdAt: '2026-12-08T09:30:00Z',
    },
  ] as const;
  const calls = [
    { id: 'c1', tableCode: 'T4', reason: 'bill', createdAt: '2026-12-08T09:45:00Z' },
  ] as const;
  const reviews = [
    { id: 'r1', stars: 5, firstName: 'Kofi', createdAt: '2026-12-08T08:00:00Z' },
  ] as const;

  it('puts the newest first, mixing orders, calls and reviews, and skips cancelled orders', () => {
    const out = mergeActivity(orders, calls, reviews, 10);
    expect(out.map((a) => a.id)).toEqual(['c1', 'o1', 'r1']);
    expect(out[1]).toMatchObject({ kind: 'order', number: 12, pesewas: 5000 });
  });

  it('keeps only the newest few', () => {
    expect(mergeActivity(orders, calls, reviews, 2).map((a) => a.id)).toEqual(['c1', 'o1']);
  });
});
