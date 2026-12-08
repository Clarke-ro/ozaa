import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Bike, ShoppingBag, Utensils } from 'lucide-react-native';
import type { Order } from '@/lib/api/types';
import { orderChannel } from '@/lib/channels';
import { STATUS_TONES, type StatusTone } from '@/theme/palette';
import { tokens } from '@/theme/tokens';
import { Text } from '@/ui/Text';
import { fontFamily, useTheme } from '@/ui/theme';

type How = 'dineIn' | 'pickup' | 'delivery' | 'chowdeck' | 'takeaway';

/** How the order leaves the kitchen, for the line under the name. */
function orderHow(order: Order): How {
  if (orderChannel(order) === 'chowdeck') return 'chowdeck';
  if (order.tableCode) return 'dineIn';
  if (order.source === 'pickup' || order.source === 'delivery') return order.source;
  return 'takeaway';
}

const ICON = {
  dineIn: Utensils,
  pickup: ShoppingBag,
  takeaway: ShoppingBag,
  delivery: Bike,
  chowdeck: Bike,
} as const;

/**
 * The top of a kitchen ticket: a light tint of the stage colour (brand.md: no strong coloured
 * headers), a round icon for how it leaves, who it is for, and the order number on a white tag.
 * Menu-link orders show the customer's name, never the phone (Act 843).
 */
export function TicketHead({ order, tone }: { order: Order; tone: StatusTone }) {
  const theme = useTheme();
  const { t } = useTranslation();
  const tint = STATUS_TONES[theme.scheme][tone];
  const how = orderHow(order);
  const Icon = ICON[how];
  const name = order.tableCode
    ? t('ownerOrders.table', { code: order.tableCode })
    : (order.contact?.name ?? t('ownerKitchen.walkIn'));

  return (
    <View style={[styles.head, { backgroundColor: tint.bg }]}>
      <View style={[styles.avatar, { backgroundColor: theme.surface }]}>
        <Icon size={20} color={tint.ink} />
      </View>
      <View style={styles.flex}>
        <Text style={[styles.name, { color: theme.text }]} numberOfLines={1}>
          {name}
        </Text>
        <Text style={[styles.how, { color: tint.ink }]} numberOfLines={1}>
          {t(`ownerKitchen.how.${how}`)}
        </Text>
      </View>
      <View style={[styles.tag, { backgroundColor: theme.surface }]}>
        <Text style={[styles.number, { color: theme.text }]}>#{order.number}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  head: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: tokens.space[3],
    padding: tokens.space[3],
  },
  avatar: {
    width: 40,
    height: 40,
    borderRadius: tokens.radius.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  flex: { flex: 1, minWidth: 0 },
  name: { fontSize: 18, lineHeight: 24, fontFamily: fontFamily.strong },
  how: { fontSize: 14, lineHeight: 18 },
  tag: {
    paddingHorizontal: tokens.space[3],
    paddingVertical: 6,
    borderRadius: tokens.owner.controls.radius,
  },
  number: {
    fontSize: 17,
    lineHeight: 22,
    fontFamily: fontFamily.strong,
    fontVariant: ['tabular-nums'],
  },
});
