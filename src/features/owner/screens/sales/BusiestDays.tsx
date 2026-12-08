import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { SalesReport } from '@/lib/api/types';
import { pesewas } from '@/lib/brand';
import { formatMoney } from '@/lib/money';
import { Text } from '@/ui/Text';
import { useTheme } from '@/ui/theme';
import { ColumnChart } from '../../kit';
import { shortMoney } from '../insights/insightsModel';
import { Panel } from './Panel';
import { weekdayAverages } from './overviewModel';

// 5 Jan 2026 is a Monday: the seven days after it give the weekday names in the owner's language.
const A_MONDAY = Date.UTC(2026, 0, 5);

/**
 * "Busiest days": the average sales on each day of the week over the period, Monday first, so an
 * owner can see which days need more staff. The busiest day is picked at first.
 */
export function BusiestDays({
  report: r,
  from,
  to,
  style,
}: {
  report: SalesReport;
  /** First and last day of the period (YYYY-MM-DD, venue time); null for all time. */
  from: string | null;
  to: string | null;
  style?: object;
}) {
  const theme = useTheme();
  const { t, i18n } = useTranslation();
  const averages = weekdayAverages(r.days, from, to);
  const best = averages.indexOf(Math.max(...averages));
  const [picked, setPicked] = useState<number | null>(null);
  const money = (amount: number) => formatMoney(pesewas(amount), r.currency);
  const name = (w: number) =>
    new Date(A_MONDAY + w * 86_400_000).toLocaleDateString(i18n.language, {
      weekday: 'short',
      timeZone: 'UTC',
    });
  return (
    <Panel
      title={t('ownerSales.busiestDays')}
      style={style}
      right={
        <Text style={{ color: theme.meta, fontSize: 13, lineHeight: 18 }}>
          {t('ownerSales.busiestLead')}
        </Text>
      }
    >
      {r.orderCount === 0 ? (
        <Text variant="body" style={{ color: theme.muted }}>
          {t('ownerSales.empty')}
        </Text>
      ) : (
        <ColumnChart
          bars={averages.map((value, w) => ({ label: name(w), value }))}
          picked={picked ?? best}
          onPick={setPicked}
          format={money}
          axis={(v) => shortMoney(v, r.currency)}
          summary={t('ownerSales.busiestSummary')}
          height={200}
        />
      )}
    </Panel>
  );
}
