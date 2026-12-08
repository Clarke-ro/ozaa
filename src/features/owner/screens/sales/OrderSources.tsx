import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import type { SalesReport } from '@/lib/api/types';
import { pesewas } from '@/lib/brand';
import { formatMoney } from '@/lib/money';
import { tokens } from '@/theme/tokens';
import { Text } from '@/ui/Text';
import { useTheme } from '@/ui/theme';
import { chartColors } from '../../kit';
import { Panel } from './Panel';
import { ShareLegend } from './ShareLegend';
import { shares } from './overviewModel';

const SOURCES = ['table', 'pickup', 'delivery'] as const;

/**
 * "Where orders came from", in the place of the picture's customer map: the report has no
 * areas, but it does split sales by walk-in, pickup and delivery. One thick bar in pieces,
 * then the key.
 */
export function OrderSources({ report: r, style }: { report: SalesReport; style?: object }) {
  const theme = useTheme();
  const { t } = useTranslation();
  const colors = chartColors(theme);
  const values = SOURCES.map((s) => r.bySource.find((row) => row.source === s)?.pesewas ?? 0);
  const percents = shares(values);
  const rows = SOURCES.map((source, i) => ({
    key: source,
    label: t(`ownerSales.source.${source}`),
    value: formatMoney(pesewas(values[i] ?? 0), r.currency),
    percent: percents[i] ?? 0,
    color: colors[i % colors.length]!,
  }));
  return (
    <Panel title={t('ownerSales.bySource')} style={style}>
      {r.valuePesewas === 0 ? (
        <Text variant="body" style={{ color: theme.muted }}>
          {t('ownerSales.empty')}
        </Text>
      ) : (
        <>
          <View style={styles.bar} importantForAccessibility="no-hide-descendants">
            {rows
              .filter((row) => row.percent > 0)
              .map((row) => (
                <View
                  key={row.key}
                  style={[styles.piece, { flex: row.percent, backgroundColor: row.color.swatch }]}
                />
              ))}
          </View>
          <ShareLegend rows={rows} />
        </>
      )}
    </Panel>
  );
}

const styles = StyleSheet.create({
  bar: { flexDirection: 'row', gap: 4, height: 28, marginVertical: tokens.space[2] },
  piece: { borderRadius: 8, minWidth: 8 },
});
