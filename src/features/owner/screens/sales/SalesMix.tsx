import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import type { SalesReport } from '@/lib/api/types';
import { tokens } from '@/theme/tokens';
import { Text } from '@/ui/Text';
import { useTheme } from '@/ui/theme';
import { BarList } from '../../kit';
import { Panel } from './Panel';
import { paymentShares } from './salesModel';

const pct = (part: number, whole: number) => (whole > 0 ? Math.round((part / whole) * 100) : 0);

/**
 * Two cards side by side: how it was paid as a share of order value, and how orders stand now.
 * Where orders came from has its own card higher up the page.
 */
export function SalesMix({ report: r, wide }: { report: SalesReport; wide: boolean }) {
  const theme = useTheme();
  const { t } = useTranslation();
  const payments = paymentShares(r).map((row) => ({
    key: row.key,
    label: row.key === 'unpaid' ? t('ownerSales.unpaid') : t(`ownerSales.method.${row.key}`),
    value: `${row.percent}%`,
    share: row.percent,
  }));
  const s = r.byStatus;
  const inProgress = s.received + s.preparing + s.ready;
  const all = inProgress + s.served + s.cancelled;
  const status = [
    { key: 'progress', label: t('ownerSales.stats.inProgress'), count: inProgress },
    { key: 'completed', label: t('ownerSales.stats.completed'), count: s.served },
    { key: 'cancelled', label: t('ownerSales.stats.cancelled'), count: s.cancelled },
  ].map((row) => ({
    key: row.key,
    label: row.label,
    value: t('ownerSales.orders', { count: row.count }),
    share: pct(row.count, all),
  }));
  const col = wide ? styles.col : undefined;
  // Same white cards as the rest of the page (Panel), with the title inside, side by side.
  // BarList sits in its own View so the card's gap doesn't open up between its rows.
  return (
    <View style={[styles.row, !wide && styles.stack]}>
      <Panel title={t('ownerSales.payments')} style={col}>
        <View>
          <BarList rows={payments} />
        </View>
        <Text style={[styles.note, { color: theme.meta }]}>{t('ownerSales.paymentsNote')}</Text>
      </Panel>
      <Panel title={t('ownerSales.orderStatus')} style={col}>
        <View>
          <BarList rows={status} />
        </View>
      </Panel>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'stretch', gap: tokens.space[6] },
  stack: { flexDirection: 'column' },
  col: { flex: 1, minWidth: 0 },
  note: { fontSize: 13, lineHeight: 18 },
});
