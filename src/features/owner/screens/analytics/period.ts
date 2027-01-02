import type { SalesRangeId } from '../../desk/salesRange';

/** The period Analytics shows. Both tabs share it, so switching tab keeps the dates. */
export type Period = { range: SalesRangeId; from: string; to: string };

/** The two tabs of Analytics: money (Sales) and guests (what was Insights). */
export type AnalyticsTab = 'sales' | 'guests';

const isDay = (v: string) => /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v));

/** Why a custom date range isn't ready yet, or null when Analytics can query it. */
export type PeriodError = 'incomplete' | 'format' | 'order';

/** A named period is always ready; picked dates need two real days, the first not after the last. */
export function periodReady(p: Period): boolean {
  return periodError(p) === null;
}

export function periodError(p: Period): PeriodError | null {
  if (p.range !== 'custom') return null;
  const from = p.from.trim();
  const to = p.to.trim();
  if (!from || !to) return 'incomplete';
  if (!isDay(from) || !isDay(to)) return 'format';
  if (from > to) return 'order';
  return null;
}

/** The tab a link asks for (`?tab=guests`). Anything else opens Sales. */
export function analyticsTab(param: string | string[] | undefined): AnalyticsTab {
  return param === 'guests' ? 'guests' : 'sales';
}
