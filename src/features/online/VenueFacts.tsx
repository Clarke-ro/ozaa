import { Linking, Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Bike, Clock, Phone, ShoppingBag } from 'lucide-react-native';
import type { LucideIcon } from 'lucide-react-native';
import type { VenuePublic } from '@/lib/api/types';
import { pesewas } from '@/lib/brand';
import { DEFAULT_CURRENCY, formatMoney } from '@/lib/money';
import { onlineOrderingOf } from '@/lib/onlineOrdering';
import { formatPhone } from '@/lib/phone';
import { todayHours } from '@/lib/time';
import { tokens } from '@/theme/tokens';
import { Text } from '@/ui/Text';
import { guestFont, useTheme } from '@/ui/theme';

type Fact = { key: string; icon: LucideIcon; title: string; value: string; onPress?: () => void };

/**
 * The venue's facts in the side menu as a 2×2 grid of grey tiles (design canvas, 30 Nov 2026):
 * pickup time, delivery fee, today's hours and a Call tile that rings the venue. Short values
 * only; the full details are on the venue's About page.
 */
export function VenueFacts({ venue }: { venue: VenuePublic }) {
  const { t } = useTranslation();
  const theme = useTheme();
  const ordering = onlineOrderingOf(venue.onlineOrdering);
  const delivery = ordering.delivery;
  const facts: Fact[] = [
    ...(ordering.enabled && ordering.pickup.enabled
      ? [
          {
            key: 'pickup',
            icon: ShoppingBag,
            title: t('linkOrder.pickup'),
            value: t('online.minutes', { minutes: ordering.pickup.prepMinutes }),
          },
        ]
      : []),
    ...(ordering.enabled && delivery.enabled
      ? [
          {
            key: 'delivery',
            icon: Bike,
            title: t('linkOrder.delivery'),
            value:
              delivery.minimumFeePesewas > 0
                ? t('online.feeFrom', {
                    amount: formatMoney(
                      pesewas(delivery.minimumFeePesewas),
                      venue.currency ?? DEFAULT_CURRENCY,
                    ),
                  })
                : t('online.free'),
          },
        ]
      : []),
    {
      key: 'hours',
      icon: Clock,
      title: t('online.hours'),
      value: todayHours(venue.hours, new Date()),
    },
    ...(venue.phone
      ? [
          {
            key: 'call',
            icon: Phone,
            title: t('online.call'),
            value: formatPhone(venue.phone),
            onPress: () => void Linking.openURL(`tel:${venue.phone}`),
          },
        ]
      : []),
  ];

  return (
    <View style={styles.grid}>
      {facts.map(({ key, icon: Icon, title, value, onPress }) => {
        const body = (
          <>
            <View style={[styles.icon, { backgroundColor: theme.white }]}>
              <Icon size={16} color={theme.ink} strokeWidth={2} />
            </View>
            <View style={styles.words}>
              <Text variant="caption" style={{ color: theme.muted }}>
                {title}
              </Text>
              <Text variant="body" numberOfLines={2} style={styles.value}>
                {value}
              </Text>
            </View>
          </>
        );
        const tile = [styles.tile, { backgroundColor: theme.wash }];
        return onPress ? (
          <Pressable
            key={key}
            accessibilityRole="button"
            accessibilityLabel={`${title}, ${value}`}
            onPress={onPress}
            style={({ pressed }) => [tile, pressed && { opacity: 0.7 }]}
          >
            {body}
          </Pressable>
        ) : (
          <View key={key} style={tile}>
            {body}
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: tokens.space[2] + 2 },
  // Two to a row: half the width less half the gap.
  tile: {
    width: '48%',
    flexGrow: 1,
    padding: tokens.space[3] + 2,
    gap: tokens.space[2] + 2,
    borderRadius: 14,
    borderCurve: 'continuous',
  },
  icon: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  words: { gap: 2 },
  value: { fontFamily: guestFont.strong },
});
