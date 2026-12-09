import { StyleSheet } from 'react-native';
import { useTranslation } from 'react-i18next';
import type { InsightsReport } from '@/lib/api/types';
import { pesewas } from '@/lib/brand';
import { formatMoney } from '@/lib/money';
import { Text } from '@/ui/Text';
import { fontFamily, useTheme } from '@/ui/theme';
import { hourLabel, LineChart, Panel } from '../../kit';

const DAY = /^\d{4}-\d{2}-\d{2}$/;

/**
 * "Sales": the period's total and a smooth line through it, as Performance on Sales. The report
 * counts today by the hour ("13") and longer periods by the day ("2026-12-08").
 */
export function SalesTrend({ report: r, style }: { report: InsightsReport; style?: object }) {
  const theme = useTheme();
  const { t, i18n } = useTranslation();
  const money = (amount: number) => formatMoney(pesewas(amount), r.currency);
  const label = (raw: string) =>
    DAY.test(raw)
      ? new Date(`${raw}T12:00:00Z`).toLocaleDateString(i18n.language, {
          day: 'numeric',
          month: 'short',
          timeZone: 'UTC',
        })
      : hourLabel(Number(raw));
  const hasSales = r.series.some((p) => p.pesewas > 0);
  return (
    <Panel title={t('ownerInsights.sales')} style={style}>
      <Text style={styles.total}>{money(r.salesPesewas)}</Text>
      {hasSales && r.series.length > 1 ? (
        <LineChart
          points={r.series.map((p) => ({ label: label(p.label), value: p.pesewas }))}
          format={money}
          summary={t('ownerInsights.sales')}
        />
      ) : (
        <Text variant="body" style={{ color: theme.muted }}>
          {t('ownerSales.empty')}
        </Text>
      )}
    </Panel>
  );
}

const styles = StyleSheet.create({
  total: { fontSize: 26, lineHeight: 32, fontFamily: fontFamily.strong, marginTop: -8 },
});
