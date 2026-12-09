import { api } from '@/lib/api';
import { ownerKeys } from '../../data/keys';
import { salesRange } from '../../desk/salesRange';
import { periodReady, type Period } from '../analytics/period';

/**
 * The insights report for a period, as a query. The Guests tab and the header's Sample label use
 * the same one. The report has its own names for today and 30 days; every other period asks for
 * its exact window as "custom", worked out in the venue's time zone like Sales.
 */
export function insightsQuery(venueId: string, period: Period, openedAt: number, zone: string) {
  const apiRange = period.range === 'today' || period.range === '30d' ? period.range : 'custom';
  const span = salesRange({ id: period.range, from: period.from, to: period.to }, openedAt, zone);
  // Open-ended periods (this week, this month) run until now.
  const window =
    apiRange === 'custom' && span.since
      ? { since: span.since, until: span.until ?? new Date(openedAt).toISOString() }
      : undefined;
  return {
    queryKey: [...ownerKeys.insights(venueId, apiRange), period.range, period.from, period.to],
    queryFn: () => api.ownerGetInsights(venueId, apiRange, window),
    enabled: Boolean(venueId) && periodReady(period),
  };
}
