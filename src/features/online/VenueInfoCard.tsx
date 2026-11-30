import { Pressable, StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Bike, ChevronRight, Clock, Phone, Share2, ShoppingBag, Star } from 'lucide-react-native';
import type { LucideIcon } from 'lucide-react-native';
import type { VenuePublic } from '@/lib/api/types';
import { pesewas } from '@/lib/brand';
import { DEFAULT_CURRENCY, formatMoney } from '@/lib/money';
import { onlineOrderingOf } from '@/lib/onlineOrdering';
import { formatPhone } from '@/lib/phone';
import { hoursBox } from '@/lib/time';
import { tokens } from '@/theme/tokens';
import { Text } from '@/ui/Text';
import { guestFont, useTheme } from '@/ui/theme';

/**
 * The grey card beside the venue's name: hours, pickup time, delivery fee, phone and rating, one
 * row each, then Share and More info. Facts only, no long lines (brand.md section 8).
 */
export function VenueInfoCard({
  venue,
  onShare,
  showPickup = true,
}: {
  venue: VenuePublic;
  onShare: () => void;
  /** Off when the Pickup / Delivery switch right above already says how long. */
  showPickup?: boolean;
}) {
  const { t } = useTranslation();
  const theme = useTheme();
  const router = useRouter();
  const ordering = onlineOrderingOf(venue.onlineOrdering);
  const hours = hoursBox(venue.hours, new Date());
  const money = (amount: number) =>
    formatMoney(pesewas(amount), venue.currency ?? DEFAULT_CURRENCY);
  const delivery = ordering.delivery;
  const rows: { key: string; icon: LucideIcon; title: string; value: string }[] = [
    {
      key: 'hours',
      icon: Clock,
      title: t('online.hours'),
      value: hours.detail ? `${hours.title} · ${hours.detail}` : hours.title,
    },
    ...(showPickup && ordering.enabled && ordering.pickup.enabled
      ? [
          {
            key: 'pickup',
            icon: ShoppingBag,
            title: t('linkOrder.pickup'),
            value: t('online.readyIn', { minutes: ordering.pickup.prepMinutes }),
          },
        ]
      : []),
    ...(ordering.enabled && delivery.enabled
      ? [
          {
            key: 'delivery',
            icon: Bike,
            title: t('linkOrder.delivery'),
            value: [
              delivery.minimumFeePesewas > 0
                ? t('online.feeFrom', { amount: money(delivery.minimumFeePesewas) })
                : null,
              delivery.freeOverPesewas != null
                ? t('online.freeOver', { amount: money(delivery.freeOverPesewas) })
                : null,
              t('online.upToKm', { km: delivery.maxDistanceKm }),
            ]
              .filter(Boolean)
              .join(' · '),
          },
        ]
      : []),
    ...(venue.phone
      ? [{ key: 'phone', icon: Phone, title: t('online.phone'), value: formatPhone(venue.phone) }]
      : []),
    ...(venue.rating
      ? [
          {
            key: 'rating',
            icon: Star,
            title: t('online.rating'),
            value: `${venue.rating.average.toFixed(1)} · ${t('home.ratings', { count: venue.rating.count })}`,
          },
        ]
      : []),
  ];

  return (
    <View style={[styles.card, { backgroundColor: theme.wash }]}>
      {rows.map(({ key, icon: Icon, title, value }) => (
        <View key={key} style={styles.row}>
          <View style={[styles.icon, { backgroundColor: theme.white }]}>
            <Icon size={16} color={theme.text} strokeWidth={2} />
          </View>
          <View style={styles.words}>
            <Text variant="caption" style={styles.strong}>
              {title}
            </Text>
            <Text variant="caption" style={{ color: theme.muted }}>
              {value}
            </Text>
          </View>
        </View>
      ))}
      <View style={[styles.links, { borderColor: theme.line }]}>
        <Link icon={Share2} label={t('online.share')} onPress={onShare} />
        <Link
          label={t('online.moreInfo')}
          a11y={t('online.infoLabel', { name: venue.name })}
          onPress={() => router.push(`/${venue.slug}/about`)}
          chevron
        />
      </View>
    </View>
  );
}

function Link({
  icon: Icon,
  label,
  a11y,
  onPress,
  chevron = false,
}: {
  icon?: LucideIcon;
  label: string;
  a11y?: string;
  onPress: () => void;
  chevron?: boolean;
}) {
  const theme = useTheme();
  return (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel={a11y ?? label}
      onPress={onPress}
      hitSlop={8}
      style={({ pressed }) => [styles.link, pressed && { opacity: 0.6 }]}
    >
      {Icon ? <Icon size={16} color={theme.ink} strokeWidth={2} /> : null}
      <Text variant="caption" style={[styles.strong, { color: theme.ink }]}>
        {label}
      </Text>
      {chevron ? <ChevronRight size={16} color={theme.ink} strokeWidth={2} /> : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    padding: tokens.space[4],
    gap: tokens.space[3],
    borderRadius: tokens.radius.lg,
    borderCurve: 'continuous',
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: tokens.space[3] },
  icon: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  words: { flex: 1, minWidth: 0 },
  strong: { fontFamily: guestFont.strong },
  links: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingTop: tokens.space[3],
  },
  link: { flexDirection: 'row', alignItems: 'center', gap: tokens.space[1] + 2, minHeight: 32 },
});
