import { StyleSheet, View } from 'react-native';
import type { LucideIcon } from 'lucide-react-native';
import { tokens } from '@/theme/tokens';
import { FitText } from '@/ui/FitText';
import { PressableScale } from '@/ui/PressableScale';
import { useTheme } from '@/ui/theme';
import { cardStyle } from '../../kit/cardStyle';

const c = tokens.owner.controls;
const t = tokens.owner.type;

/**
 * One authoritative white stat card on Overview, sized to match the charcoal HeroCard's height
 * (136 px) and baseline so all four top-row KPI figures read as one cohesive executive strip.
 * Phones (`compact`) put the number first above a concise grey label.
 */
export function StatCard({
  label,
  value,
  icon: Icon,
  iconBg,
  iconColor,
  liveDot,
  onPress,
  compact,
}: {
  label: string;
  value: string;
  icon?: LucideIcon;
  iconBg?: string;
  iconColor?: string;
  /** Small orange live dot when an operational queue has active items. */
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
      {/* Same 30 px top line height as HeroCard so every big figure aligns across the row. */}
      <View style={styles.top}>
        <View style={styles.labelGroup}>
          {liveDot ? <View style={[styles.dot, { backgroundColor: theme.fill }]} /> : null}
          <FitText style={[styles.label, { color: theme.muted, fontFamily: theme.fonts.strong }]}>
            {label}
          </FitText>
        </View>
        {Icon ? (
          <View style={[styles.iconBadge, { backgroundColor: iconBg ?? theme.wash }]}>
            <Icon size={15} color={iconColor ?? theme.muted} strokeWidth={2.1} />
          </View>
        ) : null}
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
    minHeight: c.statMinHeight,
    paddingVertical: c.statPadding,
    paddingHorizontal: c.cardPadding,
    gap: c.statGap,
  },
  compact: {
    minHeight: 0,
    paddingVertical: 14,
    paddingHorizontal: 10,
    gap: 2,
  },
  top: {
    minHeight: 30,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: tokens.space[2],
  },
  labelGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flexShrink: 1,
  },
  iconBadge: {
    width: 28,
    height: 28,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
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
  label: { fontSize: t.body.size, lineHeight: 20 },
  value: {
    fontSize: t.hero.size,
    lineHeight: t.hero.line,
    fontVariant: ['tabular-nums'],
    letterSpacing: -0.5,
  },
  small: {
    fontSize: 26,
    lineHeight: 32,
    fontVariant: ['tabular-nums'],
    letterSpacing: -0.4,
  },
  smallLabel: { fontSize: 12, lineHeight: 16 },
});
