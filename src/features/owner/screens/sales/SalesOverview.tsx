import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { CalendarDays } from 'lucide-react-native';
import { api } from '@/lib/api';
import { pesewas } from '@/lib/brand';
import { formatMoney } from '@/lib/money';
import { tokens } from '@/theme/tokens';
import { Text } from '@/ui/Text';
import { fontFamily, useTheme } from '@/ui/theme';
import { useOwnerLayout } from '../../chrome/layout';
import { ownerKeys } from '../../data/keys';
import { percentChange } from '../../desk/salesCompare';
import { ColumnChart, PeriodSelect } from '../../kit';
import { shortMoney } from '../insights/insightsModel';
import { ChangePill } from './ChangePill';
import { Panel } from './Panel';
import { monthTotals, yearWindows } from './overviewModel';

/**
 * "Sales overview" (Clarke's picture): the year's total, its change from last year, and a bar
 * for every month. It has its own year picker, apart from the page's period, because the
 * picture's chart is always a whole year.
 */
export function SalesOverview({
  venueId,
  zone,
  openedAt,
  currency,
  style,
}: {
  venueId: string;
  zone: string;
  openedAt: number;
  currency: string;
  style?: object;
}) {
  const theme = useTheme();
  const { t, i18n } = useTranslation();
  const { wide } = useOwnerLayout();
  const thisYear = Number(new Date(openedAt).toISOString().slice(0, 4));
  const [year, setYear] = useState(thisYear);
  const windows = yearWindows(year, openedAt, zone);
  const current = useQuery({
    queryKey: [...ownerKeys.sales(venueId), 'year', year],
    queryFn: () => api.ownerGetSales(venueId, windows.current),
    enabled: Boolean(venueId),
  });
  const before = useQuery({
    queryKey: [...ownerKeys.sales(venueId), 'year', year, 'before'],
    queryFn: () => api.ownerGetSales(venueId, windows.before),
    enabled: Boolean(venueId),
  });
  const months = monthTotals(current.data?.days ?? [], year);
  const latest = months.reduce((last, v, i) => (v > 0 ? i : last), 0);
  const [picked, setPicked] = useState<number | null>(null);
  const money = (amount: number) => formatMoney(pesewas(amount), currency);
  const total = current.data?.valuePesewas ?? 0;
  const change = before.data ? percentChange(total, before.data.valuePesewas) : null;
  const monthName = (m: number) =>
    new Date(Date.UTC(year, m, 15)).toLocaleDateString(i18n.language, {
      // Phones have room for one letter a month ("J F M").
      month: wide ? 'short' : 'narrow',
      timeZone: 'UTC',
    });

  return (
    <Panel
      title={t('ownerSales.overview')}
      style={style}
      right={
        <PeriodSelect<string>
          label={t('ownerSales.year')}
          value={String(year)}
          icon={<CalendarDays size={18} color={theme.text} />}
          options={[thisYear, thisYear - 1].map((y) => ({
            id: String(y),
            label: y === thisYear ? t('ownerSales.thisYear') : t('ownerSales.lastYear'),
          }))}
          onChange={(id) => {
            setYear(Number(id));
            setPicked(null);
          }}
        />
      }
    >
      <View style={styles.figure}>
        <Text style={styles.total}>{current.data ? money(total) : '–'}</Text>
        {change === null ? null : (
          <View style={styles.vs}>
            <Text style={[styles.note, { color: theme.meta }]}>{t('ownerSales.fromLastYear')}</Text>
            <ChangePill percent={change} />
          </View>
        )}
      </View>
      <ColumnChart
        bars={months.map((value, m) => ({ label: monthName(m), value }))}
        picked={picked ?? latest}
        onPick={setPicked}
        format={money}
        axis={(v) => shortMoney(v, currency)}
        summary={t('ownerSales.overviewSummary')}
      />
    </Panel>
  );
}

const styles = StyleSheet.create({
  figure: { gap: tokens.space[1], marginTop: -tokens.space[2] },
  total: { fontSize: 30, lineHeight: 38, fontFamily: fontFamily.strong },
  vs: { flexDirection: 'row', alignItems: 'center', gap: tokens.space[2] },
  note: { fontSize: 13, lineHeight: 18 },
});
