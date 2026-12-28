import type { ActivityLogEntry } from '@/lib/api/types';
import {
  activityHref,
  buildActivityCsv,
  groupActivityByDay,
  periodSinceIso,
} from './activityModel';

const NOW = Date.parse('2026-12-28T15:00:00Z');
const DAY = 24 * 60 * 60_000;

function sample(overrides: Partial<ActivityLogEntry> = {}): ActivityLogEntry {
  return {
    id: 'log_1',
    category: 'order',
    action: 'order.placed',
    title: 'Order #25 placed',
    detail: '2 items',
    actor: { type: 'guest', id: null, name: 'Guest', role: null },
    target: { type: 'order', id: 'ord_25' },
    amountPesewas: 5500,
    tableCode: '4',
    orderNumber: 25,
    occurredAt: new Date(NOW - 10 * 60_000).toISOString(),
    ...overrides,
  };
}

test('periodSinceIso returns start of day for today, rolling offsets for 7d/30d, and undefined for all', () => {
  expect(periodSinceIso('all', NOW)).toBeUndefined();
  expect(periodSinceIso('7d', NOW)).toBe(new Date(NOW - 7 * DAY).toISOString());
  expect(periodSinceIso('30d', NOW)).toBe(new Date(NOW - 30 * DAY).toISOString());
  const todayIso = periodSinceIso('today', NOW)!;
  expect(Date.parse(todayIso)).toBeLessThanOrEqual(NOW);
  expect(NOW - Date.parse(todayIso)).toBeLessThan(DAY);
});

test('groupActivityByDay splits entries into Today, Yesterday, and earlier formatted dates', () => {
  const entries = [
    sample({ id: 'log_1', occurredAt: new Date(NOW - 15 * 60_000).toISOString() }),
    sample({ id: 'log_2', occurredAt: new Date(NOW - DAY - 60_000).toISOString() }),
    sample({ id: 'log_3', occurredAt: new Date(NOW - 3 * DAY).toISOString() }),
  ];
  const groups = groupActivityByDay(entries, NOW, { today: 'Today', yesterday: 'Yesterday' });
  expect(groups).toHaveLength(3);
  expect(groups[0]?.label).toBe('Today');
  expect(groups[1]?.label).toBe('Yesterday');
  expect(groups[2]?.label).toMatch(/25 Dec|Dec 25/);
});

test('activityHref maps target types to the matching owner route', () => {
  expect(activityHref(sample({ target: { type: 'order', id: 'ord_9' } }))).toBe(
    '/owner/orders/ord_9',
  );
  expect(activityHref(sample({ target: { type: 'reservation', id: 'res_1' } }))).toBe(
    '/owner/floor',
  );
  expect(activityHref(sample({ target: { type: 'ingredient', id: 'ing_1' } }))).toBe(
    '/owner/stock',
  );
  expect(activityHref(sample({ target: { type: 'feedback', id: 'fbk_1' } }))).toBe(
    '/owner/feedback',
  );
  expect(activityHref(sample({ target: null }))).toBeNull();
});

test('buildActivityCsv escapes quotes, commas, and spreadsheet formulas', () => {
  const csv = buildActivityCsv(
    [
      sample({
        title: '=SUM(A1:A2), "quoted"',
        detail: 'Line one',
      }),
    ],
    'GHS',
  );
  const lines = csv.split('\n');
  expect(lines).toHaveLength(2);
  expect(lines[0]).toContain('Occurred at,Category,Action,Title');
  expect(lines[1]).toContain('"\'=SUM(A1:A2), ""quoted"""');
  expect(lines[1]).toContain('#25');
});
