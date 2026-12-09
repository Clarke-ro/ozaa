import { Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Check, Phone, Users } from 'lucide-react-native';
import type { Reservation } from '@/lib/api/types';
import { formatPhone } from '@/lib/phone';
import { mealOf } from '@/lib/reservations';
import { PLAN_TONES } from '@/theme/palette';
import { tokens } from '@/theme/tokens';
import { Text } from '@/ui/Text';
import { fontFamily, useTheme } from '@/ui/theme';
import { cardStyle } from '../../../kit';

/**
 * One booking, as in Clarke's picture: the time in a mint square (or "On Dine" once seated), the
 * guest's name, the table and party size, the phone, and on the right the meal and the deposit
 * ("Paid" with a tick, "Unpaid"). Cancelled and no-show bookings are greyed.
 */
export function BookingCard({
  booking,
  tableLabel,
  timeZone,
  onPress,
}: {
  booking: Reservation;
  tableLabel: string | null;
  timeZone: string;
  onPress: () => void;
}) {
  const theme = useTheme();
  const { t } = useTranslation();
  const tones = PLAN_TONES[theme.scheme];
  const closed = booking.status === 'cancelled' || booking.status === 'no_show';
  const block = closed
    ? { fill: theme.wash, ink: theme.muted }
    : booking.status === 'seated'
      ? tones.onDine
      : tones.reserved;
  const time = new Date(booking.startsAt).toLocaleTimeString([], {
    hour: 'numeric',
    minute: '2-digit',
    timeZone,
  });
  const name = booking.name ?? t('ownerBookings.noName');
  const deposit = booking.deposit;
  const label = [
    name,
    time,
    tableLabel,
    t('ownerFloor.plan.people', { count: booking.partySize }),
    t(`ownerBookings.status.${booking.status}`),
  ]
    .filter(Boolean)
    .join(', ');

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={({ pressed, hovered }) => [
        cardStyle(theme),
        styles.card,
        closed && styles.closed,
        (pressed || hovered) && { opacity: 0.7 },
      ]}
    >
      <View style={[styles.block, { backgroundColor: block.fill }]}>
        <Text style={[styles.blockText, { color: block.ink }]}>
          {booking.status === 'seated' ? t('ownerFloor.plan.block.onDine') : time}
        </Text>
      </View>
      <View style={styles.middle}>
        <Text style={styles.name} numberOfLines={1}>
          {name}
        </Text>
        <View style={styles.meta}>
          {tableLabel ? (
            <Text variant="caption" style={{ color: theme.muted }} numberOfLines={1}>
              {tableLabel}
            </Text>
          ) : null}
          <Users size={14} color={theme.muted} strokeWidth={2} />
          <Text variant="caption" style={{ color: theme.muted }}>
            {booking.partySize}
          </Text>
        </View>
        {booking.phone ? (
          <View style={styles.meta}>
            <Phone size={13} color={theme.meta} strokeWidth={2} />
            <Text variant="caption" style={{ color: theme.meta }} numberOfLines={1}>
              {formatPhone(booking.phone)}
            </Text>
          </View>
        ) : null}
      </View>
      <View style={styles.right}>
        <Text variant="caption" style={{ color: theme.meta }}>
          {closed
            ? t(`ownerBookings.status.${booking.status}`)
            : t(`ownerBookings.meal.${mealOf(booking.startsAt, timeZone)}`)}
        </Text>
        {deposit && !closed ? (
          <View style={styles.meta}>
            {deposit.status === 'paid' ? (
              <Check size={14} color={theme.success} strokeWidth={2.5} />
            ) : null}
            <Text
              variant="caption"
              style={{ color: deposit.status === 'due' ? theme.warning : theme.text }}
            >
              {t(`ownerBookings.deposit.${deposit.status}`)}
            </Text>
          </View>
        ) : null}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12 },
  closed: { opacity: 0.6 },
  block: {
    width: 56,
    height: 56,
    borderRadius: tokens.radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 4,
  },
  blockText: { fontSize: 13, lineHeight: 17, fontFamily: fontFamily.strong, textAlign: 'center' },
  middle: { flex: 1, minWidth: 0, gap: 3 },
  name: { fontSize: 15, lineHeight: 20, fontFamily: fontFamily.strong },
  meta: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  right: { alignItems: 'flex-end', gap: 4, maxWidth: 96 },
});
