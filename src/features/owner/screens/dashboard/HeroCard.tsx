import { StyleSheet, View } from 'react-native';
import { ChevronRight } from 'lucide-react-native';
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
 * Today's primary sales card in the venue's own warm accent tint (soft apricot in light mode,
 * deep warm tint in dark mode, automatically adapting to any restaurant's chosen brand colour).
 * Keeps contrast crisp without the stark black slab, and carries a sharp 6 px delta badge when
 * yesterday's comparison is available.
 */
export function HeroCard({
  label,
  value,
  delta,
  caption,
  link,
  onPress,
  compact,
}: {
  label: string;
  value: string;
  /** Optional % change vs yesterday; omitted when there is no comparison. */
  delta?: SalesDelta;
  /** Short comparison label under the amount (e.g. "vs yesterday"), shown on wide screens. */
  caption?: string;
  link: string;
  /** Missing when this person may not open Sales. */
  onPress?: () => void;
  compact?: boolean;
}) {
  const theme = useTheme();
  const deltaText = delta
    ? `${delta.tone === 'up' ? '+' : '-'}${Math.round(delta.percent)}%`
    : null;

  return (
    <View style={[styles.card, compact && styles.compact, { backgroundColor: theme.tint }]}>
      {/* Subtle 1 px tinted frame derived from the venue accent so no hex values are hardcoded. */}
      <View
        pointerEvents="none"
        style={[StyleSheet.absoluteFill, styles.frame, { borderColor: theme.ink }]}
      />
      <View style={styles.top}>
        <View style={styles.labelRow}>
          <Text
            variant="caption"
            style={[styles.label, { color: theme.badgeInk, fontFamily: theme.fonts.strong }]}
            numberOfLines={1}
          >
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
            style={({ pressed }) => [styles.link, { opacity: pressed ? 0.65 : 1 }]}
          >
            <Text
              variant="caption"
              style={[styles.linkText, { color: theme.badgeInk, fontFamily: theme.fonts.strong }]}
            >
              {link}
            </Text>
            <ChevronRight size={14} color={theme.badgeInk} strokeWidth={2.2} />
          </PressableScale>
        ) : null}
      </View>

      <Text
        style={[
          styles.value,
          compact && styles.compactValue,
          { color: theme.text, fontFamily: theme.fonts.strong },
        ]}
        numberOfLines={1}
        adjustsFontSizeToFit
      >
        {value}
      </Text>

      {caption && !compact ? (
        <Text
          variant="caption"
          style={[styles.caption, { color: theme.badgeInk }]}
          numberOfLines={1}
        >
          {caption}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    flexGrow: 1,
    minHeight: 112,
    borderRadius: c.cardRadius,
    borderCurve: 'continuous',
    paddingVertical: 18,
    paddingHorizontal: 20,
    gap: 8,
    justifyContent: 'center',
    overflow: 'hidden',
  },
  frame: {
    borderRadius: c.cardRadius,
    borderCurve: 'continuous',
    borderWidth: 1,
    opacity: 0.2,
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
  label: { fontSize: 13, lineHeight: 18 },
  link: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    minHeight: 30,
    paddingHorizontal: 4,
  },
  linkText: { fontSize: 13, lineHeight: 18 },
  value: {
    fontSize: 30,
    lineHeight: 36,
    letterSpacing: -0.6,
    fontVariant: ['tabular-nums'],
  },
  caption: { fontSize: 12, lineHeight: 16, opacity: 0.8 },
  compact: {
    minHeight: 0,
    paddingVertical: tokens.space[4],
    paddingHorizontal: 18,
    gap: 6,
  },
  compactValue: { fontSize: 28, lineHeight: 34, letterSpacing: -0.5 },
});
