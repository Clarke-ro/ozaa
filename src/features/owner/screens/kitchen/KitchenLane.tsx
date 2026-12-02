import { ScrollView, StyleSheet, View } from 'react-native';
import type { ReactNode } from 'react';
import type { StatusTone } from '@/theme/palette';
import { STATUS_TONES } from '@/theme/palette';
import { tokens } from '@/theme/tokens';
import { Text } from '@/ui/Text';
import { fontFamily, useTheme } from '@/ui/theme';

/**
 * One lane of the kitchen display: a light tinted header with the lane's name and count
 * (Clarke, 2 Dec 2026), then its tickets, scrolling on their own when there are many.
 */
export function KitchenLane({
  title,
  label,
  count,
  tone,
  empty,
  bare,
  children,
}: {
  title: string;
  /** Read out for the header, e.g. "To cook, 3 orders". */
  label: string;
  count: number;
  tone: StatusTone;
  empty: string;
  /** Phones: the tabs above already name the lane, so leave the header out. */
  bare?: boolean;
  children: ReactNode;
}) {
  const theme = useTheme();
  const tint = STATUS_TONES[theme.scheme][tone];
  return (
    <View style={styles.lane}>
      {bare ? null : (
        <View
          accessibilityRole="header"
          accessibilityLabel={label}
          style={[styles.head, { backgroundColor: tint.bg }]}
        >
          <Text style={[styles.title, { color: tint.ink }]}>{title}</Text>
          <View style={[styles.count, { backgroundColor: theme.surface }]}>
            <Text style={[styles.countText, { color: tint.ink }]}>{count}</Text>
          </View>
        </View>
      )}
      {count === 0 ? (
        <Text style={[styles.empty, { color: theme.meta }]}>{empty}</Text>
      ) : (
        <ScrollView contentContainerStyle={styles.list}>{children}</ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  lane: { flex: 1, minWidth: 0, minHeight: 0, gap: tokens.space[3] },
  head: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: tokens.space[2],
    minHeight: 48,
    borderRadius: tokens.radius.md,
    borderCurve: 'continuous',
  },
  title: { fontSize: 18, lineHeight: 24, fontFamily: fontFamily.strong },
  count: {
    minWidth: 28,
    paddingHorizontal: 8,
    borderRadius: tokens.radius.full,
    alignItems: 'center',
  },
  countText: {
    fontSize: 15,
    lineHeight: 24,
    fontFamily: fontFamily.strong,
    fontVariant: ['tabular-nums'],
  },
  list: { gap: tokens.space[3], paddingBottom: tokens.space[4] },
  empty: { fontSize: 15, lineHeight: 22, textAlign: 'center', paddingVertical: tokens.space[10] },
});
