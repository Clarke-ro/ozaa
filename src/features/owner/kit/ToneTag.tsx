import { StyleSheet, View } from 'react-native';
import type { LucideIcon } from 'lucide-react-native';
import { STATUS_TONES, type StatusTone } from '@/theme/palette';
import { Text } from '@/ui/Text';
import { useTheme } from '@/ui/theme';

/**
 * Sharply rounded semantic badge in the app's status tones (Paid green, MoMo blue, Cooking amber).
 * Never uses checkmarks; optional leading icon is for channel tags (e.g. Store for Counter).
 */
export function ToneTag({
  label,
  tone,
  icon: Icon,
}: {
  label: string;
  tone: StatusTone;
  icon?: LucideIcon;
}) {
  const theme = useTheme();
  const colours = STATUS_TONES[theme.scheme][tone];
  return (
    <View style={[styles.tag, { backgroundColor: colours.bg }]}>
      {Icon ? <Icon size={13} color={colours.ink} strokeWidth={2.2} /> : null}
      <Text style={[styles.text, { color: colours.ink, fontFamily: theme.fonts.strong }]}>
        {label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  tag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 6,
    alignSelf: 'flex-start',
  },
  text: { fontSize: 12, lineHeight: 16 },
});
