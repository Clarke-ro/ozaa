import { Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import type { Order } from '@/lib/api/types';
import { pesewas } from '@/lib/brand';
import { formatMoney } from '@/lib/money';
import { statusKey } from '@/lib/orderTimeline';
import { tokens } from '@/theme/tokens';
import { Text } from '@/ui/Text';
import { fontFamily, useTheme } from '@/ui/theme';
import { historyChannel, itemsLine } from '../../../desk/orderHistory';
import { formatWhen } from '../../../desk/noticeForm';
import { orderPlace, paidLabel } from '../orderPlace';
import { COLUMN } from './historyColumns';

/**
 * One finished order. Wide screens: one row of the History table (order, time, items, channel,
 * payment, total, status). Phones: two lines, where it went and the total, then the time, how it
 * was paid and the status. A rejected order's total is struck through: no money came of it.
 */
export function HistoryRow({
  order,
  wide,
  currency,
  timeZone,
  onOpen,
}: {
  order: Order;
  wide: boolean;
  currency: string;
  timeZone: string;
  onOpen: () => void;
}) {
  const theme = useTheme();
  const { t } = useTranslation();
  const rejected = order.status === 'cancelled';
  const where = orderPlace(order, t).where;
  const time = formatWhen(order.createdAt, timeZone).slice(11);
  const total = formatMoney(pesewas(order.totalPesewas), currency);
  const status = rejected ? t('ownerOrders.history.rejected') : t(statusKey(order));
  const unpaid = !rejected && order.paymentStatus !== 'paid';
  const pay = rejected && order.paidPesewas === 0 ? '-' : paidLabel(order, t);
  const statusColor = rejected ? theme.error : theme.success;
  const totalStyle = [styles.total, rejected && { color: theme.meta, ...styles.struck }];
  const payStyle = [{ color: unpaid ? theme.warning : theme.text }, unpaid && styles.strong];

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={t('ownerOrders.history.rowLabel', {
        where,
        number: order.number,
        status,
        total,
      })}
      onPress={onOpen}
      style={({ pressed }) => [
        wide ? styles.wide : styles.compact,
        pressed && { backgroundColor: theme.wash },
      ]}
    >
      {wide ? (
        <>
          <Text style={[styles.cell, { width: COLUMN.order }]} numberOfLines={1}>
            <Text style={[styles.cell, styles.strong]}>{where}</Text>
            <Text style={[styles.cell, { color: theme.meta }]}> #{order.number}</Text>
          </Text>
          <Text style={[styles.cell, styles.num, { width: COLUMN.time, color: theme.muted }]}>
            {time}
          </Text>
          <Text style={[styles.cell, styles.flex, { color: theme.muted }]} numberOfLines={1}>
            {itemsLine(order.lines)}
          </Text>
          <Text style={[styles.cell, { width: COLUMN.channel, color: theme.muted }]}>
            {t(`ownerOrders.history.channel.${historyChannel(order)}`)}
          </Text>
          <Text style={[styles.cell, { width: COLUMN.payment }, payStyle]} numberOfLines={1}>
            {pay}
          </Text>
          <Text style={[styles.cell, styles.end, { width: COLUMN.total }, totalStyle]}>
            {total}
          </Text>
          <Text
            style={[
              styles.cell,
              styles.end,
              styles.strong,
              { width: COLUMN.status, color: statusColor },
            ]}
          >
            {status}
          </Text>
        </>
      ) : (
        <>
          <View style={styles.line}>
            <Text style={[styles.body, styles.flex, styles.strong]} numberOfLines={1}>
              {where}
              <Text style={[styles.body, { color: theme.meta }]}> #{order.number}</Text>
            </Text>
            <Text style={[styles.body, totalStyle]}>{total}</Text>
          </View>
          <View style={styles.line}>
            <Text style={[styles.small, styles.flex, { color: theme.muted }]} numberOfLines={1}>
              {time} · <Text style={[styles.small, payStyle]}>{pay}</Text>
            </Text>
            <Text style={[styles.small, styles.strong, { color: statusColor }]}>{status}</Text>
          </View>
        </>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  wide: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: tokens.space[3],
    paddingHorizontal: tokens.space[5],
    minHeight: 48,
  },
  compact: { paddingHorizontal: tokens.space[4], paddingVertical: tokens.space[3], gap: 2 },
  line: { flexDirection: 'row', alignItems: 'center', gap: tokens.space[2] },
  cell: { fontSize: 14, lineHeight: 20 },
  flex: { flex: 1, minWidth: 0 },
  num: { fontVariant: ['tabular-nums'] },
  end: { textAlign: 'right' },
  strong: { fontFamily: fontFamily.strong },
  total: { fontFamily: fontFamily.strong, fontVariant: ['tabular-nums'] },
  struck: { textDecorationLine: 'line-through' },
  small: { fontSize: 13, lineHeight: 18 },
  body: { fontSize: 15, lineHeight: 20 },
});
