import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import type { Order } from '@/lib/api/types';
import { pesewas } from '@/lib/brand';
import { formatMoney } from '@/lib/money';
import type { StatusTone } from '@/theme/palette';
import { tokens } from '@/theme/tokens';
import { Button } from '@/ui/Button';
import { Text } from '@/ui/Text';
import { useTheme } from '@/ui/theme';
import { cardStyle, StatusPill, ToneTag } from '../../kit';
import { paidLabel, paymentMethodTag } from './orderPlace';
import { amountDue } from './orderSteps';

const PAYMENT_TONE: Record<Order['paymentStatus'], StatusTone | 'neutral'> = {
  paid: 'success',
  part_paid: 'bill',
  unpaid: 'neutral',
  refunded: 'alert',
};

/**
 * Payment summary card on Order Detail: sharp 6 px method and status tags (no checkmarks),
 * remaining balance when unpaid, and a clean Mark paid button for staff who may collect money.
 */
export function OrderPayment({
  order,
  currency,
  canMarkPaid,
  onMarkPaid,
}: {
  order: Order;
  currency: string;
  canMarkPaid: boolean;
  onMarkPaid: () => void;
}) {
  const theme = useTheme();
  const { t } = useTranslation();
  const due = amountDue(order);
  const methodTag = paymentMethodTag(order, t);
  const tone = PAYMENT_TONE[order.paymentStatus];

  return (
    <View style={[cardStyle(theme), styles.card]}>
      <View style={styles.top}>
        <Text
          variant="body-strong"
          accessibilityRole="header"
          style={[styles.heading, { color: theme.text }]}
        >
          {t('ownerOrders.detail.payment')}
        </Text>
        <View style={styles.tags}>
          {methodTag ? <ToneTag label={methodTag} tone="info" /> : null}
          {tone === 'neutral' ? (
            <StatusPill label={paidLabel(order, t)} tone="neutral" boxed icon={false} />
          ) : (
            <ToneTag label={paidLabel(order, t)} tone={tone} />
          )}
        </View>
      </View>

      <Text variant="caption" style={[styles.detail, { color: theme.muted }]}>
        {order.paymentMethod
          ? t(`ownerOrders.method.${order.paymentMethod}`)
          : order.paymentStatus !== 'paid' && due > 0 && order.status !== 'cancelled'
            ? t('ownerOrders.detail.stillToPay', { amount: formatMoney(pesewas(due), currency) })
            : paidLabel(order, t)}
      </Text>

      {canMarkPaid ? (
        <Button
          label={t('ownerOrders.markPaid.open')}
          tone="secondary"
          onPress={onMarkPaid}
          style={styles.btn}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    padding: tokens.owner.controls.cardPadding,
    gap: tokens.space[3],
  },
  top: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: tokens.space[2],
  },
  heading: { fontSize: 15, lineHeight: 20 },
  tags: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  detail: { fontSize: 13, lineHeight: 18 },
  btn: { minHeight: 40, alignSelf: 'flex-start' },
});
