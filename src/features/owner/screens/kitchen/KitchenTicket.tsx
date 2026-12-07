import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import type { Order } from '@/lib/api/types';
import { STATUS_TONES, type StatusTone } from '@/theme/palette';
import { tokens } from '@/theme/tokens';
import { Button } from '@/ui/Button';
import { Text } from '@/ui/Text';
import { fontFamily, useTheme } from '@/ui/theme';
import { cardStyle } from '../../kit';
import { ticketAge } from '../../desk/ops';
import { ChannelTag } from '../orders/ChannelTag';
import { OrderNote } from '../orders/OrderNote';
import { orderPlace, waitedLabel } from '../orders/orderPlace';

/**
 * One kitchen ticket, read from a step away: where it goes, the order number, how long it has
 * waited, every dish in large type with its extras, the guest's note, then one big button.
 * A finished ticket stays a while so the cooks see what went out; its only button is a quiet
 * Undo, for a ticket marked ready by mistake.
 */
export function KitchenTicket({
  order,
  now,
  tint,
  next,
  quiet = false,
  busy,
  onNext,
}: {
  order: Order;
  now: number;
  tint: StatusTone;
  /** The button's words, or null when this person has no move here. */
  next: string | null;
  /** An outline button (Undo), so it never looks like the next step. */
  quiet?: boolean;
  busy: boolean;
  onNext: () => void;
}) {
  const theme = useTheme();
  const { t } = useTranslation();
  const tones = STATUS_TONES[theme.scheme];
  const { where, channel } = orderPlace(order, t);
  const age = ticketAge(order.createdAt, now);
  // Amber past 10 minutes, red past 20, as on the Orders board.
  const pill = age.tone === 'very_late' ? tones.alert : age.tone === 'late' ? tones.bill : null;

  return (
    <View style={[cardStyle(theme), styles.card]}>
      <View style={styles.head}>
        <View style={styles.flex}>
          <ChannelTag channel={channel} />
          <Text style={styles.where} numberOfLines={1}>
            {where}
          </Text>
          <Text style={[styles.number, { color: theme.meta }]}>#{order.number}</Text>
        </View>
        <View
          accessibilityLabel={t('ownerOrders.waitedLabel', { count: age.minutes })}
          style={[styles.pill, { backgroundColor: pill ? pill.bg : theme.wash }]}
        >
          <Text style={[styles.pillText, { color: pill ? pill.ink : theme.muted }]}>
            {waitedLabel(age.minutes, t)}
          </Text>
        </View>
      </View>

      <View style={styles.lines}>
        {order.lines.map((line) => {
          const extra = [...(line.modifiers ?? []).map((m) => m.name), line.note]
            .filter(Boolean)
            .join(' · ');
          return (
            <View key={line.id} style={styles.line}>
              <Text style={styles.qty}>{line.quantity}×</Text>
              <View style={styles.flex}>
                <Text style={styles.dish}>{line.name}</Text>
                {extra ? <Text style={[styles.extra, { color: theme.muted }]}>{extra}</Text> : null}
              </View>
            </View>
          );
        })}
        <OrderNote note={order.note} />
      </View>

      {next ? (
        <Button
          label={next}
          tone={quiet ? 'secondary' : 'tinted'}
          tint={tint}
          loading={busy}
          onPress={onNext}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { padding: tokens.space[4], gap: tokens.space[3] },
  head: { flexDirection: 'row', alignItems: 'flex-start', gap: tokens.space[3] },
  flex: { flex: 1, minWidth: 0 },
  where: { fontSize: 20, lineHeight: 26, fontFamily: fontFamily.strong },
  number: { fontSize: 15, lineHeight: 20 },
  pill: {
    paddingHorizontal: tokens.space[3],
    paddingVertical: 4,
    borderRadius: tokens.radius.full,
  },
  pillText: { fontSize: 15, lineHeight: 20, fontFamily: fontFamily.strong },
  lines: { gap: tokens.space[2] },
  line: { flexDirection: 'row', alignItems: 'flex-start', gap: tokens.space[2] },
  // Big enough to read from the stove.
  qty: {
    minWidth: 32,
    fontSize: 19,
    lineHeight: 26,
    fontFamily: fontFamily.strong,
    fontVariant: ['tabular-nums'],
  },
  dish: { fontSize: 19, lineHeight: 26, fontFamily: fontFamily.strong },
  extra: { fontSize: 15, lineHeight: 20 },
});
