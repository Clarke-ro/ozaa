import { StyleSheet, View } from 'react-native';
import type { LucideIcon } from 'lucide-react-native';
import { tokens } from '@/theme/tokens';
import { FitText } from '@/ui/FitText';
import { PressableScale } from '@/ui/PressableScale';
import { useTheme } from '@/ui/theme';
import { cardStyle } from '../../kit/cardStyle';

/**
 * One clean white KPI card on Today. Wide screens show the muted label (with an optional crisp
 * icon or live status dot) above the tabular number; phones stack the number cleanly over the
 * short label so all three fit comfortably in one balanced row.
 */
export function StatCard({
  label,
  value,
  icon: Icon,
  liveDot,
  onPress,
  compact,
}: {
  label: string;
  value: string;
  /** Subtle category icon on wide screens. */
  icon?: LucideIcon;
  /** Shows a small brand-orange live dot when an operational queue has waiting items. */
  liveDot?: boolean;
  /** Missing when this person may not open the page behind the number. */
  onPress?: () => void;
  compact?: boolean;
}) {
  const theme = useTheme();
  const body = compact ? (
    <>
      <View style={styles.phoneTop}>
        <FitText style={[styles.small, { fontFamily: theme.fonts.strong }]}>{value}</FitText>
        {liveDot ? <View style={[styles.dot, { backgroundColor: theme.fill }]} /> : null}
      </View>
      <FitText style={[styles.smallLabel, { color: theme.muted }]}>{label}</FitText>
    </>
  ) : (
    <>
      <View style={styles.top}>
        <View style={styles.labelGroup}>
          {liveDot ? <View style={[styles.dot, { backgroundColor: theme.fill }]} /> : null}
          <FitText style={[styles.label, { color: theme.muted, fontFamily: theme.fonts.strong }]}>
            {label}
          </FitText>
        </View>
        {Icon ? <Icon size={16} color={theme.meta} strokeWidth={1.9} /> : null}
      </View>
      <FitText style={[styles.value, { fontFamily: theme.fonts.strong }]}>{value}</FitText>
    </>
  );
  const spoken = `${label} ${value}`;
  const look = [cardStyle(theme), styles.card, compact && styles.compact];

  if (!onPress) {
    return (
      <View style={look} accessible accessibilityLabel={spoken}>
        {body}
      </View>
    );
  }
  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityLabel={spoken}
      onPress={onPress}
      style={({ pressed }) => [look, pressed && { backgroundColor: theme.wash }]}
    >
      {body}
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  card: {
    flex: 1,
    minWidth: 0,
    minHeight: 112,
    paddingVertical: 18,
    paddingHorizontal: 18,
    gap: 10,
    justifyContent: 'center',
  },
  compact: {
    minHeight: 0,
    paddingVertical: 14,
    paddingHorizontal: 12,
    gap: 4,
  },
  top: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: tokens.space[2],
    minHeight: 20,
  },
  labelGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flexShrink: 1,
  },
  phoneTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  dot: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  label: { fontSize: 13, lineHeight: 18 },
  value: {
    fontSize: 28,
    lineHeight: 34,
    fontVariant: ['tabular-nums'],
    letterSpacing: -0.5,
  },
  small: {
    fontSize: 24,
    lineHeight: 30,
    fontVariant: ['tabular-nums'],
    letterSpacing: -0.4,
  },
  smallLabel: { fontSize: 12, lineHeight: 16 },
});
