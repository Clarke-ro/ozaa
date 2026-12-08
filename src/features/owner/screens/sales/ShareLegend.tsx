import { StyleSheet, View } from 'react-native';
import { tokens } from '@/theme/tokens';
import { Text } from '@/ui/Text';
import { fontFamily, useTheme } from '@/ui/theme';
import type { ChartColor } from '../../kit';

export type LegendRow = {
  key: string;
  label: string;
  value: string;
  percent: number;
  color: ChartColor;
};

/**
 * The key under a share chart (Clarke's picture): a coloured square, the name, the amount, a
 * thin line, then the percent in the same colour.
 */
export function ShareLegend({ rows }: { rows: readonly LegendRow[] }) {
  const theme = useTheme();
  return (
    <View style={styles.list}>
      {rows.map((row) => (
        <View
          key={row.key}
          style={styles.row}
          accessible
          accessibilityLabel={`${row.label}: ${row.value}, ${row.percent}%`}
        >
          <View style={[styles.swatch, { backgroundColor: row.color.swatch }]} />
          <View style={styles.text}>
            <Text numberOfLines={1} style={styles.label}>
              {row.label}
            </Text>
            <Text numberOfLines={1} style={[styles.value, { color: theme.meta }]}>
              {row.value}
            </Text>
          </View>
          <View style={[styles.rule, { backgroundColor: theme.line }]} />
          <Text style={[styles.percent, { color: row.color.ink }]}>{`${row.percent}%`}</Text>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  list: { gap: tokens.space[3] },
  row: { flexDirection: 'row', alignItems: 'center', gap: tokens.space[3] },
  swatch: { width: 14, height: 14, borderRadius: 4 },
  text: { flexShrink: 1, minWidth: 0 },
  label: { fontSize: 14, lineHeight: 18 },
  value: { fontSize: 12, lineHeight: 16 },
  rule: { flex: 1, minWidth: tokens.space[3], height: 1 },
  percent: { fontSize: 14, lineHeight: 18, fontFamily: fontFamily.strong },
});
