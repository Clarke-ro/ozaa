import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Bike, Globe, Store } from 'lucide-react-native';
import { Text } from '@/ui/Text';
import { useTheme } from '@/ui/theme';
import type { OrderTag } from './orderPlace';

// Chowdeck's own dark green, so staff spot its orders at a glance (Clarke, 30 Nov 2026). White
// text on it is about 7.9:1, well past the 4.5:1 rule.
const CHOWDECK_GREEN = '#0B5E43';
const ON_CHOWDECK = '#FFFFFF';

/**
 * Sharply rounded channel badge with icon: Counter (venue tint + Store icon),
 * Chowdeck (Chowdeck green + Bike icon), or Online (neutral wash + Globe icon).
 */
export function ChannelTag({ channel }: { channel: OrderTag }) {
  const { t } = useTranslation();
  const theme = useTheme();
  if (!channel) return null;
  const chowdeck = channel === 'chowdeck';
  const counter = channel === 'counter';
  const bg = chowdeck ? CHOWDECK_GREEN : counter ? theme.tint : theme.wash;
  const ink = chowdeck ? ON_CHOWDECK : counter ? theme.badgeInk : theme.text;
  const Icon = chowdeck ? Bike : counter ? Store : Globe;
  return (
    <View accessibilityRole="text" style={[styles.tag, { backgroundColor: bg }]}>
      <Icon size={13} color={ink} strokeWidth={2.2} />
      <Text style={[styles.label, { color: ink, fontFamily: theme.fonts.strong }]}>
        {t(`ownerOrders.channel.${channel}`)}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  tag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    alignSelf: 'flex-start',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 6,
  },
  label: { fontSize: 12, lineHeight: 16 },
});
