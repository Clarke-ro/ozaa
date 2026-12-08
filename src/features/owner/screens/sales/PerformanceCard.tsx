import { useTranslation } from 'react-i18next';
import type { SalesReport } from '@/lib/api/types';
import { Text } from '@/ui/Text';
import { useTheme } from '@/ui/theme';
import { hourLabel, LineChart } from '../../kit';
import { Panel } from './Panel';

const DAY_MS = 86_400_000;

/**
 * "Performance" (Clarke's picture): orders on each day of the period as a smooth line, with the
 * busiest day called out at its peak. Quiet days count as zero so the line never skips one.
 */
export function PerformanceCard({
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
  const byDate = new Map(r.days.map((d) => [d.date, d.orders]));
  const dates =
    from && to
      ? Array.from(
          { length: Math.round((Date.parse(to) - Date.parse(from)) / DAY_MS) + 1 },
          (_, i) =>
            new Date(Date.parse(`${from}T00:00:00Z`) + i * DAY_MS).toISOString().slice(0, 10),
        )
      : [...byDate.keys()].sort();
  const label = (date: string) =>
    new Date(`${date}T12:00:00Z`).toLocaleDateString(i18n.language, {
      day: 'numeric',
      month: 'short',
      timeZone: 'UTC',
    });
  // A single day (today, yesterday) has one point, so it is drawn by the hour instead.
  const hours = r.byHour.map((h) => h.hour);
  const first = Math.min(...hours);
  const points =
    dates.length >= 2
      ? dates.map((date) => ({ label: label(date), value: byDate.get(date) ?? 0 }))
      : hours.length
        ? Array.from({ length: Math.max(...hours) - first + 1 }, (_, i) => ({
            label: hourLabel(first + i),
            value: r.byHour.find((h) => h.hour === first + i)?.orders ?? 0,
          }))
        : [];
  return (
    <Panel
      title={t('ownerSales.performance')}
      style={style}
      right={
        <Text style={{ color: theme.meta, fontSize: 13, lineHeight: 18 }}>
          {t(dates.length >= 2 ? 'ownerSales.performanceLead' : 'ownerSales.performanceLeadHour')}
        </Text>
      }
    >
      {r.orderCount === 0 || points.length < 2 ? (
        <Text variant="body" style={{ color: theme.muted }}>
          {t('ownerSales.empty')}
        </Text>
      ) : (
        <LineChart
          points={points}
          format={(v) => t('ownerSales.orders', { count: v })}
          summary={t('ownerSales.performanceSummary')}
        />
      )}
    </Panel>
  );
}
