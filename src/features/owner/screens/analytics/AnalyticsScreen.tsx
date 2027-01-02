import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { CalendarDays, ChartColumn, Users } from 'lucide-react-native';
import { api } from '@/lib/api';
import { useOwnerSession } from '@/features/session';
import { tokens } from '@/theme/tokens';
import { Button } from '@/ui/Button';
import { Text } from '@/ui/Text';
import { useTheme } from '@/ui/theme';
import { useOwnerLayout } from '../../chrome/layout';
import { OwnerPage } from '../../chrome/OwnerPage';
import { ownerKeys } from '../../data/keys';
import { SALES_RANGES, type SalesRangeId } from '../../desk/salesRange';
import { downloadCsv, EmptyCard, Field, PeriodSelect, StatusPill } from '../../kit';
import { GuestsTab } from '../insights/GuestsTab';
import { insightsQuery } from '../insights/insightsQuery';
import { SalesTab } from '../sales/SalesTab';
import { salesCsv } from '../sales/salesCsv';
import { salesQuery } from '../sales/salesQuery';
import { analyticsTab, periodError, type AnalyticsTab, type Period } from './period';

// Only a safety net while the venue loads; every venue has a zone in its opening hours.
const FALLBACK_ZONE = 'Africa/Accra';
const TABS: readonly AnalyticsTab[] = ['sales', 'guests'];

/**
 * Analytics: Sales (money) and Guests (what was Insights) as two tabs of one page (Clarke,
 * 8 Dec 2026). The welcome, the Sales or Guests choice, the period and the dates belong to the
 * page, so switching between them keeps the period. Export report sits in the header on the Sales tab; the Sample label on Guests.
 */
export function AnalyticsScreen() {
  const theme = useTheme();
  const { t } = useTranslation();
  const router = useRouter();
  const { wide } = useOwnerLayout();
  const params = useLocalSearchParams<{ tab?: string }>();
  const tab = analyticsTab(params.tab);
  const venueId = useOwnerSession((state) => state.venueId) ?? '';
  const firstName = useOwnerSession((state) => state.firstName);
  const [period, setPeriod] = useState<Period>({ range: '30d', from: '', to: '' });
  const venue = useQuery({
    queryKey: ownerKeys.venue(venueId),
    queryFn: () => api.ownerGetVenue(venueId),
    enabled: Boolean(venueId),
  });
  const zone = venue.data?.hours.timezone ?? FALLBACK_ZONE;
  const [openedAt] = useState(() => Date.now());
  // The same queries the tabs run (react-query shares them), for the header's button and label.
  const { query: salesOptions } = salesQuery(venueId, period, openedAt, zone);
  const sales = useQuery({ ...salesOptions, enabled: tab === 'sales' && salesOptions.enabled });
  const guestsQuery = insightsQuery(venueId, period, openedAt, zone);
  const guests = useQuery({ ...guestsQuery, enabled: tab === 'guests' && guestsQuery.enabled });
  const r = sales.data;
  const cell = wide ? styles.cell : undefined;
  const props = { venueId, zone, openedAt, period, wide };
  const customError = periodError(period);
  const dateErrorText =
    customError === 'format'
      ? t('ownerInsights.customFormatError')
      : customError === 'order'
        ? t('ownerInsights.customOrderError')
        : undefined;

  return (
    <OwnerPage
      width="wide"
      compactTitle
      title={
        firstName ? t('ownerSales.welcome', { name: firstName }) : t('ownerSales.welcomePlain')
      }
      tools={
        <>
          {/* Sales or Guests, as a card like the period beside it (Clarke, 9 Dec 2026). */}
          <PeriodSelect<AnalyticsTab>
            label={t('ownerAnalytics.view')}
            value={tab}
            icon={
              tab === 'sales' ? (
                <ChartColumn size={18} color={theme.text} />
              ) : (
                <Users size={18} color={theme.text} />
              )
            }
            onChange={(next) => router.setParams({ tab: next })}
            options={TABS.map((id) => ({ id, label: t(`ownerAnalytics.tab.${id}`) }))}
          />
          <PeriodSelect<SalesRangeId>
            label={t('ownerSales.period')}
            value={period.range}
            icon={<CalendarDays size={18} color={theme.text} />}
            onChange={(range) => setPeriod((p) => ({ ...p, range }))}
            options={[...SALES_RANGES, 'custom' as const].map((id) => ({
              id,
              label: t(`ownerSales.range.${id}`),
            }))}
          />
        </>
      }
      action={
        tab === 'sales' ? (
          <Button
            label={t('ownerSales.exportReport')}
            disabled={!r || r.days.length === 0}
            onPress={() =>
              r
                ? void downloadCsv(
                    salesCsv(r),
                    `cravins-sales-${period.range}.csv`,
                    t('ownerAnalytics.tab.sales'),
                  )
                : undefined
            }
          />
        ) : guests.data?.sample ? (
          <StatusPill label={t('ownerDash.sample')} tone="neutral" boxed />
        ) : undefined
      }
    >
      <Text style={[styles.lead, { color: theme.muted }]}>{t(`ownerAnalytics.lead.${tab}`)}</Text>
      {period.range === 'custom' ? (
        <View style={[styles.dates, wide && styles.row]}>
          <View style={cell}>
            <Field
              icon={CalendarDays}
              label={t('ownerInsights.from')}
              placeholder="2026-11-01"
              value={period.from}
              onChangeText={(from) => setPeriod((p) => ({ ...p, from }))}
              error={period.from.trim() ? dateErrorText : undefined}
            />
          </View>
          <View style={cell}>
            <Field
              icon={CalendarDays}
              label={t('ownerInsights.to')}
              placeholder="2026-11-12"
              value={period.to}
              onChangeText={(to) => setPeriod((p) => ({ ...p, to }))}
              error={period.to.trim() && customError === 'format' ? dateErrorText : undefined}
            />
          </View>
        </View>
      ) : null}
      {customError ? (
        <EmptyCard
          icon={CalendarDays}
          title={t('ownerInsights.customEmptyTitle')}
          description={dateErrorText ?? t('ownerInsights.customEmptyBody')}
        />
      ) : tab === 'sales' ? (
        <SalesTab {...props} />
      ) : (
        <GuestsTab {...props} />
      )}
    </OwnerPage>
  );
}

const styles = StyleSheet.create({
  lead: { fontSize: 15, lineHeight: 22, marginTop: -tokens.space[3] },
  dates: { gap: tokens.space[3] },
  row: { flexDirection: 'row', alignItems: 'stretch' },
  cell: { flex: 1, minWidth: 0 },
});
