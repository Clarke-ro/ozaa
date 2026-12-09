import { StyleSheet, View } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { tokens } from '@/theme/tokens';
import { Text } from '@/ui/Text';
import { useTheme } from '@/ui/theme';
import { DeskWait } from '../../chrome/OwnerPage';
import { formatWhen } from '../../desk/noticeForm';
import { periodReady, type Period } from '../analytics/period';
import { BusiestDays } from './BusiestDays';
import { MoreDetail } from './MoreDetail';
import { OrderSources } from './OrderSources';
import { PaidSplit } from './PaidSplit';
import { PerformanceCard } from './PerformanceCard';
import { RecentActivity } from './RecentActivity';
import { SalesOverview } from './SalesOverview';
import { StatRow } from './StatRow';
import { TopDishes } from './TopDishes';
import { salesQuery } from './salesQuery';

const DAY_MS = 24 * 60 * 60 * 1000;
const WEEK_MS = 7 * DAY_MS;

/**
 * The Sales tab of Analytics, in Clarke's layout (8 Dec 2026): four figure cards; Sales overview
 * beside Top dishes; where orders came from, recent activity and performance; busiest days beside
 * online or in person. The older breakdowns follow under More detail.
 */
export function SalesTab({
  venueId,
  zone,
  openedAt,
  period,
  wide,
}: {
  venueId: string;
  zone: string;
  /** The moment the page opened: day boundaries only move at midnight. */
  openedAt: number;
  period: Period;
  wide: boolean;
}) {
  const theme = useTheme();
  const { t } = useTranslation();
  const { filter, query } = salesQuery(venueId, period, openedAt, zone);
  const sales = useQuery(query);
  const r = sales.data;
  // The period's first and last day in the venue's calendar; the last is today unless the range
  // ends earlier (yesterday ends at today's midnight).
  const day = (iso: string) => formatWhen(iso, zone).slice(0, 10);
  const chartFrom = filter.since ? day(filter.since) : null;
  const chartTo = filter.since
    ? day(
        filter.until
          ? new Date(Date.parse(filter.until) - DAY_MS).toISOString()
          : new Date(openedAt).toISOString(),
      )
    : null;
  const cell = wide ? styles.cell : undefined;

  return (
    <DeskWait
      loading={sales.isPending && periodReady(period)}
      error={sales.isError}
      onRetry={() => void sales.refetch()}
    >
      {r ? (
        <View style={styles.stack}>
          <View style={styles.figures}>
            <StatRow report={r} vsLabel={t(`ownerSales.vs.${period.range}`)} wide={wide} />
            {r.previous === null ? (
              <Text variant="caption" style={{ color: theme.muted }}>
                {t('ownerSales.noPrevious')}
              </Text>
            ) : null}
          </View>
          <View style={[styles.cards, wide && styles.row]}>
            <SalesOverview
              venueId={venueId}
              zone={zone}
              openedAt={openedAt}
              currency={r.currency}
              style={wide ? styles.twoThirds : undefined}
            />
            <TopDishes
              report={r}
              periodLabel={t(`ownerSales.range.${period.range}`)}
              style={cell}
            />
          </View>
          <View style={[styles.cards, wide && styles.row]}>
            <OrderSources report={r} style={cell} />
            <RecentActivity
              venueId={venueId}
              currency={r.currency}
              since={filter.since ?? new Date(openedAt - WEEK_MS).toISOString()}
              openedAt={openedAt}
              style={cell}
            />
            <PerformanceCard report={r} from={chartFrom} to={chartTo} style={cell} />
          </View>
          <View style={[styles.cards, wide && styles.row]}>
            <BusiestDays
              report={r}
              from={chartFrom}
              to={chartTo}
              style={wide ? styles.twoThirds : undefined}
            />
            <PaidSplit report={r} style={cell} />
          </View>
          <MoreDetail report={r} wide={wide} />
        </View>
      ) : null}
    </DeskWait>
  );
}

const styles = StyleSheet.create({
  // The picture's even 24 px between rows of cards.
  stack: { gap: tokens.space[6] },
  figures: { gap: tokens.space[2] },
  cards: { gap: tokens.space[6] },
  row: { flexDirection: 'row', alignItems: 'stretch' },
  cell: { flex: 1, minWidth: 0 },
  twoThirds: { flex: 2, minWidth: 0 },
});
