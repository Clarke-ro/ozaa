import { StyleSheet, View } from 'react-native';
import { ChevronRight } from 'lucide-react-native';
import { HERO_SURFACE } from '@/theme/palette';
import { tokens } from '@/theme/tokens';
import { PressableScale } from '@/ui/PressableScale';
import { Text } from '@/ui/Text';
import { useTheme } from '@/ui/theme';
import { ToneTag } from '../../kit';

const c = tokens.owner.controls;

export type SalesDelta = {
  percent: number;
  tone: 'up' | 'down';
};

/**
 * The day's main number on a deep charcoal card with crisp white text (14:1 contrast): gives
 * Overview immediate visual authority and anchors the top KPI row. Carries an optional sharp
 * 6 px delta badge, the translucent "View sales ›" pill, and the plain-English comparison line.
 */
export function HeroCard({
  label,
  value,
  delta,
  note,
  link,
  onPress,
  compact,
}: {
  label: string;
  value: string;
  /** Optional % change vs yesterday; omitted when there is no comparison. */
  delta?: SalesDelta;
  /** One sentence under the number, e.g. "You made GH₵2,480 today, 12% more than yesterday." */
  note?: string;
  link: string;
  /** Missing when this person may not open the page behind the number. */
  onPress?: () => void;
  /** Phones: no 136 px minimum and tighter padding, so the card is only as tall as its words. */
  compact?: boolean;
}) {
  const theme = useTheme();
  const bg = HERO_SURFACE;
  const ink = tokens.color.white.hex;
  const deltaText = delta
    ? `${delta.tone === 'up' ? '+' : '-'}${Math.round(delta.percent)}%`
    : null;

  return (
    <View style={[styles.card, compact && styles.compact, { backgroundColor: bg }]}>
      <View style={styles.top}>
        <View style={styles.labelRow}>
          <Text variant="body-strong" style={{ color: ink }} numberOfLines={1}>
            {label}
          </Text>
          {delta && deltaText ? (
            <ToneTag label={deltaText} tone={delta.tone === 'up' ? 'success' : 'alert'} />
          ) : null}
        </View>
        {onPress ? (
          <PressableScale
            accessibilityRole="link"
            accessibilityLabel={link}
            onPress={onPress}
            hitSlop={tokens.space[2]}
            style={({ pressed }) => [styles.pill, { opacity: pressed ? 0.7 : 1 }]}
          >
            {/* A see-through layer of white ink so the pill reads cleanly on charcoal. */}
            <View style={[StyleSheet.absoluteFill, styles.pillFill, { backgroundColor: ink }]} />
            <Text variant="caption" style={{ color: ink, fontFamily: theme.fonts.strong }}>
              {link}
            </Text>
            <ChevronRight size={14} color={ink} strokeWidth={2.2} />
          </PressableScale>
        ) : null}
      </View>
      <Text
        style={[
          styles.value,
          compact && styles.compactValue,
          { color: ink, fontFamily: theme.fonts.strong },
        ]}
        numberOfLines={1}
        adjustsFontSizeToFit
      >
        {value}
      </Text>
      {/* Phones skip the sentence: the number and View sales say enough. */}
      {note && !compact ? (
        <Text variant="caption" style={[styles.note, { color: ink }]} numberOfLines={2}>
          {note}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    flexGrow: 1,
    minHeight: c.statMinHeight,
    borderRadius: c.cardRadius,
    borderCurve: 'continuous',
    padding: c.statPadding,
    gap: c.statGap,
    overflow: 'hidden',
  },
  top: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: tokens.space[2],
  },
  labelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: tokens.space[2],
    flexShrink: 1,
  },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    height: 30,
    paddingHorizontal: tokens.space[3],
    borderRadius: tokens.radius.full,
    overflow: 'hidden',
  },
  pillFill: { opacity: 0.16, borderRadius: tokens.radius.full },
  value: {
    fontSize: tokens.owner.type.hero.size,
    lineHeight: tokens.owner.type.hero.line,
    fontVariant: ['tabular-nums'],
    letterSpacing: -0.5,
  },
  note: { opacity: 0.82 },
  compact: { minHeight: 0, padding: tokens.space[4], gap: tokens.space[2] },
  compactValue: { fontSize: 32, lineHeight: 38, letterSpacing: -0.5 },
});
