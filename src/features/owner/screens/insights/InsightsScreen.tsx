import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { CalendarDays } from 'lucide-react-native';
import { api } from '@/lib/api';
import { useOwnerSession } from '@/features/session';
import { tokens } from '@/theme/tokens';
import { Text } from '@/ui/Text';
import { useTheme } from '@/ui/theme';
import { useOwnerLayout } from '../../chrome/layout';
import { DeskWait, OwnerPage, SkeletonBlock } from '../../chrome/OwnerPage';
import { ownerKeys } from '../../data/keys';
import { SALES_RANGES, salesRange, type SalesRangeId } from '../../desk/salesRange';
import { Field, PeriodSelect, StatusPill } from '../../kit';
import { DropTip } from './DropTip';
import { InsightStats } from './InsightStats';
import { MoodList, TopDishesList } from './InsightLists';
import { ReturningCard } from './ReturningCard';
import { SalesTrend } from './SalesTrend';
import { VisitsCard } from './VisitsCard';

// Only a safety net while the venue loads; every venue has a zone in its opening hours.
const FALLBACK_ZONE = 'Africa/Accra';
const isDay = (v: string) => /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v));

/**
 * Insights in the same layout as Sales (Clarke, 8 Dec 2026): the title and period on top, four
 * figure cards (scan to order, then returning guests), the menu tip, when guests come beside
 * returning guests, then top dishes, guest mood and sales, three across.
 */
export function InsightsScreen() {
  const theme = useTheme();
  const { t } = useTranslation();
  const { wide } = useOwnerLayout();
  const venueId = useOwnerSession((state) => state.venueId) ?? '';
  const [range, setRange] = useState<SalesRangeId>('30d');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const customOk = isDay(from) && isDay(to) && from <= to;
  const venue = useQuery({
    queryKey: ownerKeys.venue(venueId),
    queryFn: () => api.ownerGetVenue(venueId),
    enabled: Boolean(venueId),
  });
  const zone = venue.data?.hours.timezone ?? FALLBACK_ZONE;
  const [openedAt] = useState(() => Date.now());
  // The report has its own names for today and 30 days; every other choice asks for its exact
  // window as "custom", worked out in the venue's time zone like Sales.
  const apiRange = range === 'today' || range === '30d' ? range : 'custom';
  const span = salesRange({ id: range, from, to }, openedAt, zone);
  // Open-ended ranges (this week, this month) run until now.
  const window =
    apiRange === 'custom' && span.since
      ? { since: span.since, until: span.until ?? new Date(openedAt).toISOString() }
      : undefined;
  const ready = Boolean(venueId) && (range !== 'custom' || customOk);
  const report = useQuery({
    queryKey: [...ownerKeys.insights(venueId, apiRange), range, from, to],
    queryFn: () => api.ownerGetInsights(venueId, apiRange, window),
    enabled: ready,
  });
  const r = report.data;
  const cell = wide ? styles.cell : undefined;

  return (
    <OwnerPage
      width="wide"
      title={t('owner.insights')}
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
        r?.sample ? <StatusPill label={t('ownerDash.sample')} tone="neutral" boxed /> : undefined
      }
    >
      <Text style={[styles.lead, { color: theme.muted }]}>{t('ownerInsights.lead')}</Text>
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
        loading={report.isPending && ready}
        error={report.isError}
        onRetry={() => void report.refetch()}
        skeleton={<SkeletonBlock height={260} />}
      >
        {r ? (
          <View style={styles.stack}>
            <InsightStats report={r} wide={wide} />
            <DropTip report={r} wide={wide} />
            <View style={[styles.cards, wide && styles.row]}>
              <VisitsCard report={r} style={wide ? styles.twoThirds : undefined} />
              <ReturningCard report={r} style={cell} />
            </View>
            <View style={[styles.cards, wide && styles.row]}>
              <TopDishesList report={r} style={cell} />
              <MoodList report={r} style={cell} />
              <SalesTrend report={r} style={cell} />
            </View>
          </View>
        ) : null}
      </DeskWait>
    </OwnerPage>
  );
}

const styles = StyleSheet.create({
  lead: { fontSize: 15, lineHeight: 22, marginTop: -tokens.space[3] },
  // The same even 24 px between rows of cards as Sales.
  stack: { gap: tokens.space[6] },
  cards: { gap: tokens.space[6] },
  dates: { gap: tokens.space[3] },
  row: { flexDirection: 'row', alignItems: 'stretch' },
  cell: { flex: 1, minWidth: 0 },
  twoThirds: { flex: 2, minWidth: 0 },
});
