import { StyleSheet, View } from 'react-native';
import type { MenuDesignPreset } from '@/lib/api/types';
import { useTheme } from '@/ui/theme';

/**
 * A tiny grey drawing of each menu design, so the owner can tell them apart at a glance.
 * Plain boxes only: no photos to load and nothing for a guest to download.
 */
export function PresetSketch({ preset }: { preset: MenuDesignPreset }) {
  const theme = useTheme();
  const block = { backgroundColor: theme.line };
  const card = [styles.card, { borderColor: theme.line, backgroundColor: theme.white }];
  switch (preset) {
    case 'studio_plate':
      return (
        <View style={styles.row}>
          {[0, 1].map((i) => (
            <View key={i} style={[card, styles.plateCard]}>
              <View style={[styles.plate, block]} />
              <View style={[styles.bar, block]} />
            </View>
          ))}
        </View>
      );
    case 'editorial':
      return (
        <View style={styles.stack}>
          {[0, 1, 2].map((i) => (
            <View key={i} style={[styles.line, { borderBottomColor: theme.line }]}>
              <View style={[styles.bar, styles.long, block]} />
              <View style={[styles.bar, styles.price, block]} />
            </View>
          ))}
        </View>
      );
    case 'showcase':
      return (
        <View style={card}>
          <View style={[styles.hero, block]} />
          <View style={[styles.bar, styles.heroBar, block]} />
        </View>
      );
    case 'quick_order':
      return (
        <View style={styles.stack}>
          {[0, 1, 2].map((i) => (
            <View key={i} style={styles.quick}>
              <View style={[styles.square, block]} />
              <View style={[styles.bar, styles.long, block]} />
              <View style={[styles.dot, { backgroundColor: theme.text }]} />
            </View>
          ))}
        </View>
      );
  }
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 6 },
  stack: { gap: 4 },
  card: { borderWidth: 1, borderRadius: 6, padding: 5, gap: 4 },
  plateCard: { flex: 1, alignItems: 'center' },
  plate: { width: 22, height: 22, borderRadius: 11 },
  bar: { height: 4, borderRadius: 2, width: '70%' },
  long: { flex: 1 },
  price: { width: 12, flex: 0 },
  line: {
    flexDirection: 'row',
    gap: 6,
    paddingBottom: 5,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  hero: { height: 30, borderRadius: 4 },
  heroBar: { width: '55%' },
  quick: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  square: { width: 10, height: 10, borderRadius: 3 },
  dot: { width: 8, height: 8, borderRadius: 4 },
});
