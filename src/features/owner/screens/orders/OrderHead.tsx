import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Printer } from 'lucide-react-native';
import type { Order } from '@/lib/api/types';
import { statusKey } from '@/lib/orderTimeline';
import { useNow } from '@/lib/useNow';
import type { StatusTone } from '@/theme/palette';
import { tokens } from '@/theme/tokens';
import { Button } from '@/ui/Button';
import { PressableScale } from '@/ui/PressableScale';
import { Text } from '@/ui/Text';
import { useTheme } from '@/ui/theme';
import { toast, ToneTag } from '../../kit';
import { acceptLeft } from './acceptBy';
import { ChannelTag } from './ChannelTag';
import { orderPlace, paidLabel } from './orderPlace';
import { canPrint } from './orderTicket';
import { usePrintTicket } from './usePrintTicket';

const STAGE_TAG: Record<Order['status'], StatusTone> = {
  received: 'order',
  accepted: 'order',
  preparing: 'info',
  ready: 'success',
  served: 'success',
  cancelled: 'alert',
};

const PAID_TAG: Record<Order['paymentStatus'], StatusTone> = {
  unpaid: 'bill',
  part_paid: 'bill',
  paid: 'success',
  refunded: 'alert',
};

/**
 * Clean top summary strip on Order Detail: sharp 6 px channel, stage, payment, and optional
 * deadline tags on the left; crisp Print button and single primary next-step CTA on the right.
 */
export function OrderHead({
  order,
  next,
  busy,
  onNext,
  currency,
}: {
  order: Order;
  next: string | null;
  busy: boolean;
  onNext: () => void;
  currency: string;
}) {
  const theme = useTheme();
  const { t } = useTranslation();
  const deadline = acceptLeft(order, useNow(30_000));
  const printer = usePrintTicket(currency);

  return (
    <View style={[styles.head, { borderBottomColor: theme.line }]}>
      <View style={styles.tags}>
        <ChannelTag channel={orderPlace(order, t).channel} />
        <ToneTag label={t(statusKey(order))} tone={STAGE_TAG[order.status]} />
        <ToneTag label={paidLabel(order, t)} tone={PAID_TAG[order.paymentStatus]} />
        {deadline ? (
          <ToneTag
            label={
              deadline.kind === 'left'
                ? t('ownerOrders.accept.left', { count: deadline.minutes })
                : t(`ownerOrders.accept.${deadline.kind}`)
            }
            tone={deadline.kind === 'left' ? 'bill' : 'alert'}
          />
        ) : null}
      </View>
      <View style={styles.actions}>
        {printer.available && canPrint(order) ? (
          <PressableScale
            accessibilityRole="button"
            accessibilityLabel={t('ownerOrders.print.button')}
            onPress={() => {
              if (printer.print(order) === false) toast.error(t('ownerOrders.print.blocked'));
            }}
            style={({ pressed }) => [
              styles.printBtn,
              {
                backgroundColor: pressed ? theme.wash : theme.surface,
                borderColor: theme.line,
              },
            ]}
          >
            <Printer size={15} color={theme.muted} strokeWidth={2} />
            <Text style={[styles.printText, { color: theme.text, fontFamily: theme.fonts.strong }]}>
              {t('ownerOrders.print.button')}
            </Text>
          </PressableScale>
        ) : null}
        {next ? <Button label={next} loading={busy} onPress={onNext} style={styles.cta} /> : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  head: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: tokens.space[3],
    paddingBottom: tokens.space[4],
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  tags: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: tokens.space[2] },
  actions: { flexDirection: 'row', alignItems: 'center', gap: tokens.space[2] },
  printBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 40,
    paddingHorizontal: 14,
    borderWidth: 1,
    borderRadius: tokens.owner.controls.radius,
    borderCurve: 'continuous',
  },
  printText: { fontSize: 14, lineHeight: 18 },
  cta: { minHeight: 40 },
});
