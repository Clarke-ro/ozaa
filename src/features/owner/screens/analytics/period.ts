import type { SalesRangeId } from '../../desk/salesRange';

/** The period Analytics shows. Both tabs share it, so switching tab keeps the dates. */
export type Period = { range: SalesRangeId; from: string; to: string };

/** The two tabs of Analytics: money (Sales) and guests (what was Insights). */
export type AnalyticsTab = 'sales' | 'guests';

const isDay = (v: string) => /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v));

/** A named period is always ready; picked dates need two real days, the first not after the last. */
export function periodReady(p: Period): boolean {
  if (p.range !== 'custom') return true;
  return isDay(p.from) && isDay(p.to) && p.from <= p.to;
}

/** The tab a link asks for (`?tab=guests`). Anything else opens Sales. */
export function analyticsTab(param: string | string[] | undefined): AnalyticsTab {
  return param === 'guests' ? 'guests' : 'sales';
}
