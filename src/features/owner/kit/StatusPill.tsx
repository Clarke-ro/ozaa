import { AlertCircle, Clock, type LucideIcon } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';
import { tokens } from '@/theme/tokens';
import { Text } from '@/ui/Text';
import { useTheme } from '@/ui/theme';

export type PillTone = 'success' | 'waiting' | 'error' | 'accent' | 'neutral';

// No checkmarks on cards or status badges (Clarke, 10 Dec 2026); only waiting/error carry icons.
const ICON: Partial<Record<PillTone, LucideIcon>> = {
  waiting: Clock,
  error: AlertCircle,
};

/**
 * Small sharply-rounded status badge ("Paid", "Waiting", "Sold out").
 * `boxed` draws a tinted 6 px rounded badge matching the unified card badge system.
 */
export function StatusPill({
  label,
  tone,
  boxed,
  icon,
}: {
  label: string;
  tone: PillTone;
  boxed?: boolean;
  icon?: boolean;
}) {
  const theme = useTheme();
  const color =
    tone === 'success'
      ? theme.success
      : tone === 'error'
        ? theme.error
        : tone === 'waiting'
          ? theme.warning
          : tone === 'accent'
            ? theme.badgeInk
            : theme.muted;
  const bg = !boxed
    ? 'transparent'
    : tone === 'accent'
      ? theme.tint
      : tone === 'success'
        ? theme.successTint
        : tone === 'error'
          ? theme.errorTint
          : tone === 'waiting'
            ? theme.warningTint
            : theme.wash;
  const Icon = icon === false ? undefined : ICON[tone];
  return (
    <View style={[styles.pill, boxed && styles.boxed, { backgroundColor: bg }]}>
      {Icon ? <Icon size={14} color={color} strokeWidth={2.2} /> : null}
      <Text
        variant={boxed ? 'caption' : 'body-strong'}
        style={[boxed && styles.boxedText, { color, fontFamily: theme.fonts.strong }]}
      >
        {label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  pill: { flexDirection: 'row', alignItems: 'center', gap: 4, alignSelf: 'flex-start' },
  boxed: {
    paddingHorizontal: tokens.space[2] + 2,
    paddingVertical: 3,
    borderRadius: 6,
  },
  boxedText: { fontSize: 12, lineHeight: 16 },
});
