import { StyleSheet, View } from 'react-native';
import { tokens } from '@/theme/tokens';
import type { LegendRow } from './ShareLegend';

/**
 * One thick bar split into rounded pieces, one per part, sized by its percent (Where orders came
 * from, Online or in person). The key under it says the same in words, so the bar is hidden
 * from screen readers.
 */
export function ShareBar({ rows }: { rows: readonly LegendRow[] }) {
  return (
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
  );
}

const styles = StyleSheet.create({
  bar: { flexDirection: 'row', gap: 4, height: 28, marginVertical: tokens.space[2] },
  piece: { borderRadius: 8, minWidth: 8 },
});
