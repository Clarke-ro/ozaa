import { api } from '@/lib/api';
import { ownerKeys } from '../../data/keys';
import { salesRange } from '../../desk/salesRange';
import { periodReady, type Period } from '../analytics/period';

/**
 * The sales report for a period, as a query. The Sales tab and the Export report button use the
 * same one, so the report is fetched once.
 */
export function salesQuery(venueId: string, period: Period, openedAt: number, zone: string) {
  const filter = salesRange({ id: period.range, from: period.from, to: period.to }, openedAt, zone);
  return {
    filter,
    query: {
      queryKey: [...ownerKeys.sales(venueId), period.range, period.from, period.to],
      queryFn: () => api.ownerGetSales(venueId, filter),
      enabled: Boolean(venueId) && periodReady(period),
    },
  };
}
