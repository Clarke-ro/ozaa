import { Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Phone, Users } from 'lucide-react-native';
import type { Reservation } from '@/lib/api/types';
import { formatPhone } from '@/lib/phone';
import { mealOf } from '@/lib/reservations';
import { PLAN_TONES } from '@/theme/palette';
import { tokens } from '@/theme/tokens';
import { PressableScale } from '@/ui/PressableScale';
import { Text } from '@/ui/Text';
import { useTheme } from '@/ui/theme';
import { cardStyle, StatusPill, ToneTag } from '../../../kit';

/**
 * One booking: the time in a mint square (or "On Dine" once seated), guest name, table and party
 * size, phone, sharp 6 px deposit badge (no checkmark), and a 1-tap "Seat now" button on open
 * bookings so hosts can seat arrivals without opening the edit sheet first.
 */
export function BookingCard({
  booking,
  tableLabel,
  timeZone,
  busy,
  onPress,
  onSeat,
}: {
  booking: Reservation;
  tableLabel: string | null;
  timeZone: string;
  busy?: boolean;
  onPress: () => void;
  onSeat?: () => void;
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
    <View style={[cardStyle(theme), styles.card, closed && styles.closed]}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={label}
        onPress={onPress}
        style={({ pressed, hovered }) => [styles.body, (pressed || hovered) && { opacity: 0.7 }]}
      >
        <View style={[styles.block, { backgroundColor: block.fill }]}>
          <Text style={[styles.blockText, { color: block.ink, fontFamily: theme.fonts.strong }]}>
            {booking.status === 'seated' ? t('ownerFloor.plan.block.onDine') : time}
          </Text>
        </View>
        <View style={styles.middle}>
          <Text style={[styles.name, { fontFamily: theme.fonts.strong }]} numberOfLines={1}>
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
            deposit.status === 'paid' ? (
              <ToneTag label={t('ownerBookings.deposit.paid')} tone="success" />
            ) : deposit.status === 'due' ? (
              <ToneTag label={t('ownerBookings.deposit.due')} tone="bill" />
            ) : (
              <StatusPill
                label={t(`ownerBookings.deposit.${deposit.status}`)}
                tone="neutral"
                boxed
              />
            )
          ) : null}
        </View>
      </Pressable>

      {booking.status === 'booked' && onSeat ? (
        <View style={[styles.foot, { borderTopColor: theme.line }]}>
          <PressableScale
            accessibilityRole="button"
            accessibilityLabel={`${t('ownerBookings.seat')}, ${name}`}
            disabled={busy}
            onPress={onSeat}
            style={({ pressed }) => [
              styles.seatBtn,
              { backgroundColor: tones.reserved.fill, opacity: pressed || busy ? 0.7 : 1 },
            ]}
          >
            <Text
              style={[
                styles.seatText,
                { color: tones.reserved.ink, fontFamily: theme.fonts.strong },
              ]}
            >
              {t('ownerBookings.seat')}
            </Text>
          </PressableScale>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { padding: 12, gap: 10 },
  body: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  closed: { opacity: 0.6 },
  block: {
    width: 56,
    height: 56,
    borderRadius: tokens.radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 4,
  },
  blockText: { fontSize: 13, lineHeight: 17, textAlign: 'center' },
  middle: { flex: 1, minWidth: 0, gap: 3 },
  name: { fontSize: 15, lineHeight: 20 },
  meta: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  right: { alignItems: 'flex-end', gap: 4, maxWidth: 96 },
  foot: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    paddingTop: 10,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  seatBtn: {
    minHeight: 36,
    paddingHorizontal: 14,
    borderRadius: tokens.owner.controls.radius,
    borderCurve: 'continuous',
    alignItems: 'center',
    justifyContent: 'center',
  },
  seatText: { fontSize: 13, lineHeight: 18 },
});
