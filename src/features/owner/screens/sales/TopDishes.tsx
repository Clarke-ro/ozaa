import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import type { SalesReport } from '@/lib/api/types';
import { pesewas } from '@/lib/brand';
import { formatMoney } from '@/lib/money';
import { tokens } from '@/theme/tokens';
import { Text } from '@/ui/Text';
import { useTheme } from '@/ui/theme';
import { chartColors, Donut, otherColor } from '../../kit';
import { shortMoney } from '../insights/insightsModel';
import { Panel } from './Panel';
import { ShareLegend } from './ShareLegend';
import { dishParts } from './overviewModel';

/**
 * "Top dishes" in place of the picture's product categories: a ring of separate pieces with
 * the period's sales in the middle, and the key under it. The report has no menu sections, so
 * the ring shows the best-selling dishes and "Others" for the rest of the sales.
 */
export function TopDishes({
  report: r,
  periodLabel,
  style,
}: {
  report: SalesReport;
  periodLabel: string;
  style?: object;
}) {
  const theme = useTheme();
  const { t } = useTranslation();
  const colors = chartColors(theme);
  const parts = dishParts(r.topItems, r.valuePesewas).map((p, i) => ({
    ...p,
    color: p.name === null ? otherColor(theme) : (colors[i] ?? otherColor(theme)),
  }));
  const money = (amount: number) => formatMoney(pesewas(amount), r.currency);
  return (
    <Panel
      title={t('ownerSales.topItems')}
      style={style}
      right={<Text style={[styles.period, { color: theme.meta }]}>{periodLabel}</Text>}
    >
      {parts.length === 0 ? (
        <Text variant="body" style={{ color: theme.muted }}>
          {t('ownerSales.empty')}
        </Text>
      ) : (
        <>
          <View style={styles.ring}>
            <Donut
              parts={parts.map((p) => ({ value: p.pesewas, color: p.color.swatch }))}
              size={180}
              stroke={22}
              gap={6}
              figure={shortMoney(r.valuePesewas, r.currency)}
              caption={t('ownerSales.stats.total')}
              label={t('ownerSales.shareTitle')}
            />
          </View>
          <ShareLegend
            rows={parts.map((p, i) => ({
              key: p.name ?? `others-${i}`,
              label: p.name ?? t('ownerSales.others'),
              value: money(p.pesewas),
              percent: p.percent,
              color: p.color,
            }))}
          />
        </>
      )}
    </Panel>
  );
}

const styles = StyleSheet.create({
  period: { fontSize: 13, lineHeight: 18 },
  ring: { alignItems: 'center', paddingVertical: tokens.space[2] },
});
