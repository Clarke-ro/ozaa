import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { CalendarDays } from 'lucide-react-native';
import { api } from '@/lib/api';
import { useOwnerSession } from '@/features/session';
import { tokens } from '@/theme/tokens';
import { Button } from '@/ui/Button';
import { Text } from '@/ui/Text';
import { useTheme } from '@/ui/theme';
import { useOwnerLayout } from '../../chrome/layout';
import { DeskWait, OwnerPage } from '../../chrome/OwnerPage';
import { ownerKeys } from '../../data/keys';
import { formatWhen } from '../../desk/noticeForm';
import { SALES_RANGES, salesRange, type SalesRangeId } from '../../desk/salesRange';
import { downloadCsv, Field, PeriodSelect } from '../../kit';
import { BusiestDays } from './BusiestDays';
import { MoreDetail } from './MoreDetail';
import { OrderSources } from './OrderSources';
import { PaidSplit } from './PaidSplit';
import { PerformanceCard } from './PerformanceCard';
import { RecentActivity } from './RecentActivity';
import { SalesOverview } from './SalesOverview';
import { StatRow } from './StatRow';
import { TopDishes } from './TopDishes';
import { salesCsv } from './salesCsv';

// Only a safety net while the venue loads; every venue has a zone in its opening hours.
const FALLBACK_ZONE = 'Africa/Accra';
const DAY_MS = 24 * 60 * 60 * 1000;
const WEEK_MS = 7 * DAY_MS;

const isDay = (v: string) => /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v));

/**
 * Sales in Clarke's analytics layout (8 Dec 2026): a welcome, the period and Export on the
 * right; four figure cards; Sales overview beside Top dishes; then where orders came from,
 * recent activity and performance, three across. The older breakdowns follow under More detail.
 */
export function SalesScreen() {
  const theme = useTheme();
  const { t } = useTranslation();
  const { wide } = useOwnerLayout();
  const venueId = useOwnerSession((state) => state.venueId) ?? '';
  const firstName = useOwnerSession((state) => state.firstName);
  const [range, setRange] = useState<SalesRangeId>('30d');
  // Picked dates are typed as YYYY-MM-DD; both days are included.
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const customOk = isDay(from) && isDay(to) && from <= to;
  const venue = useQuery({
    queryKey: ownerKeys.venue(venueId),
    queryFn: () => api.ownerGetVenue(venueId),
    enabled: Boolean(venueId),
  });
  const zone = venue.data?.hours.timezone ?? FALLBACK_ZONE;
  // The moment the page opened: day boundaries only move at midnight, and reopening refreshes it.
  const [openedAt] = useState(() => Date.now());
  const filter = salesRange({ id: range, from, to }, openedAt, zone);
  const ready = Boolean(venueId) && (range !== 'custom' || customOk);
  const sales = useQuery({
    queryKey: [...ownerKeys.sales(venueId), range, from, to],
    queryFn: () => api.ownerGetSales(venueId, filter),
    enabled: ready,
  });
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
    <OwnerPage
      width="wide"
      compactTitle
      title={
        firstName ? t('ownerSales.welcome', { name: firstName }) : t('ownerSales.welcomePlain')
      }
      tools={
        <PeriodSelect<SalesRangeId>
          label={t('ownerSales.period')}
          value={range}
          icon={<CalendarDays size={18} color={theme.text} />}
          onChange={setRange}
          options={[...SALES_RANGES, 'custom' as const].map((id) => ({
            id,
            label: t(`ownerSales.range.${id}`),
          }))}
        />
      }
      action={
        <Button
          label={t('ownerSales.exportReport')}
          disabled={!r || r.days.length === 0}
          onPress={() =>
            r
              ? void downloadCsv(salesCsv(r), `cravins-sales-${range}.csv`, t('owner.sales'))
              : undefined
          }
        />
      }
    >
      <Text style={[styles.lead, { color: theme.muted }]}>{t('ownerSales.welcomeLead')}</Text>
      {range === 'custom' ? (
        <View style={[styles.dates, wide && styles.row]}>
          <View style={cell}>
            <Field
              label={t('ownerInsights.from')}
              placeholder="2026-11-01"
              value={from}
              onChangeText={setFrom}
            />
          </View>
          <View style={cell}>
            <Field
              label={t('ownerInsights.to')}
              placeholder="2026-11-12"
              value={to}
              onChangeText={setTo}
            />
          </View>
        </View>
      ) : null}
      <DeskWait
        loading={sales.isPending && ready}
        error={sales.isError}
        onRetry={() => void sales.refetch()}
      >
        {r ? (
          <View style={styles.stack}>
            <View style={styles.figures}>
              <StatRow report={r} vsLabel={t(`ownerSales.vs.${range}`)} wide={wide} />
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
              <TopDishes report={r} periodLabel={t(`ownerSales.range.${range}`)} style={cell} />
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
    </OwnerPage>
  );
}

const styles = StyleSheet.create({
  lead: { fontSize: 15, lineHeight: 22, marginTop: -tokens.space[3] },
  // The picture's even 24 px between rows of cards.
  stack: { gap: tokens.space[6] },
  figures: { gap: tokens.space[2] },
  cards: { gap: tokens.space[6] },
  dates: { gap: tokens.space[3] },
  row: { flexDirection: 'row', alignItems: 'stretch' },
  cell: { flex: 1, minWidth: 0 },
  twoThirds: { flex: 2, minWidth: 0 },
});
