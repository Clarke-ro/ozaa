import { StyleSheet, View } from 'react-native';
import { tokens } from '@/theme/tokens';
import { Text } from '@/ui/Text';
import { fontFamily, useTheme } from '@/ui/theme';
import { useOwnerLayout } from '../../chrome/layout';
import { cardStyle } from '../cardStyle';
import { ChangePill } from './ChangePill';

/**
 * One figure at the top of Sales (Clarke's picture, 8 Dec 2026): the label, a big number, and
 * at the bottom what it is compared with beside the change. White, not coloured (his words).
 */
export function StatCard({
  label,
  value,
  note,
  change,
  small,
}: {
  label: string;
  value: string;
  /** Under the number, e.g. "vs last 30 days". */
  note: string;
  /** Whole-percent change, or null when there is nothing to compare with. */
  change: number | null;
  /**
   * A half-width phone card: a smaller number so "GH₵39,440" fits, since adjustsFontSizeToFit
   * only works in the apps, not in a phone's browser.
   */
  small?: boolean;
}) {
  const theme = useTheme();
  const { cardPad } = useOwnerLayout();
  return (
    <View
      accessible
      accessibilityLabel={`${label}: ${value}. ${change === null ? note : `${change}% ${note}`}`}
      style={[cardStyle(theme), styles.card, { padding: cardPad }]}
    >
      <Text numberOfLines={1} style={[styles.label, { color: theme.muted }]}>
        {label}
      </Text>
      <Text numberOfLines={1} adjustsFontSizeToFit style={[styles.value, small && styles.small]}>
        {value}
      </Text>
      <View style={styles.foot}>
        <Text style={[styles.note, { color: theme.meta }]}>{note}</Text>
        {change === null ? null : <ChangePill percent={change} />}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { flex: 1, minWidth: 0, gap: tokens.space[2] },
  label: { fontSize: 15, lineHeight: 20 },
  value: {
    fontSize: 30,
    lineHeight: 38,
    fontFamily: fontFamily.strong,
    fontVariant: ['tabular-nums'],
  },
  small: { fontSize: 22, lineHeight: 28 },
  foot: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: tokens.space[2],
    marginTop: 4,
  },
  note: { flexShrink: 1, fontSize: 13, lineHeight: 18 },
});
