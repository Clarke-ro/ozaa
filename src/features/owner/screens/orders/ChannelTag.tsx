import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Bike, Globe, Store } from 'lucide-react-native';
import { tokens } from '@/theme/tokens';
import { Text } from '@/ui/Text';
import { fontFamily, useTheme } from '@/ui/theme';
import type { OrderTag } from './orderPlace';

// Chowdeck's own dark green, so staff spot its orders at a glance (Clarke, 30 Nov 2026). White
// text on it is about 7.9:1, well past the 4.5:1 rule.
const CHOWDECK_GREEN = '#0B5E43';
const ON_CHOWDECK = '#FFFFFF';

/** The platform an order came from, as a small tag: Chowdeck (green), Online or Counter (grey). */
export function ChannelTag({ channel }: { channel: OrderTag }) {
  const { t } = useTranslation();
  const theme = useTheme();
  if (!channel) return null;
  const chowdeck = channel === 'chowdeck';
  const ink = chowdeck ? ON_CHOWDECK : theme.text;
  const Icon = chowdeck ? Bike : channel === 'counter' ? Store : Globe;
  return (
    <View
      accessibilityRole="text"
      style={[styles.tag, { backgroundColor: chowdeck ? CHOWDECK_GREEN : theme.wash }]}
    >
      <Icon size={12} color={ink} strokeWidth={2.5} />
      <Text style={[styles.label, { color: ink }]}>{t(`ownerOrders.channel.${channel}`)}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  tag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    alignSelf: 'flex-start',
    paddingHorizontal: tokens.space[2],
    paddingVertical: 2,
    borderRadius: tokens.radius.full,
  },
  label: { fontSize: 12, lineHeight: 16, fontFamily: fontFamily.strong },
});
