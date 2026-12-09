import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import type { ManualPaymentMethod, Reservation } from '@/lib/api/types';
import { pesewas } from '@/lib/brand';
import { formatMoney } from '@/lib/money';
import { bookingTiming } from '@/lib/reservations';
import { tokens } from '@/theme/tokens';
import { Button } from '@/ui/Button';
import { Text } from '@/ui/Text';
import { useTheme } from '@/ui/theme';
import { Chips, ConfirmDialog } from '../../../kit';

const METHODS: readonly ManualPaymentMethod[] = [
  'cash',
  'momo_merchant',
  'card_machine',
  'bank_transfer',
];

/**
 * What staff can do with a booking that is still to come: seat the guests, mark a no-show once
 * they are 15 minutes late, cancel, and take or give back the deposit. All secondary buttons: the
 * sheet's one filled button is Save.
 */
export function BookingActions({
  booking,
  currency,
  now,
  mayRefund,
  busy,
  onSeat,
  onNoShow,
  onCancel,
  onDeposit,
  onRefund,
}: {
  booking: Reservation;
  currency: string;
  now: Date;
  mayRefund: boolean;
  busy: boolean;
  onSeat: () => void;
  onNoShow: () => void;
  onCancel: () => void;
  onDeposit: (method: ManualPaymentMethod) => void;
  onRefund: () => void;
}) {
  const theme = useTheme();
  const { t } = useTranslation();
  const [method, setMethod] = useState<ManualPaymentMethod>('cash');
  const [confirming, setConfirming] = useState(false);
  const deposit = booking.deposit;
  const amount = deposit ? formatMoney(pesewas(deposit.amountPesewas), currency) : '';
  const open = booking.status === 'booked';

  return (
    <View style={styles.stack}>
      {deposit?.status === 'due' ? (
        <View style={styles.group}>
          <Text variant="body-strong">{t('ownerBookings.depositDue', { amount })}</Text>
          <Chips
            single
            label={t('ownerBookings.depositHow')}
            options={METHODS.map((id) => ({ id, label: t(`ownerOrders.method.${id}`) }))}
            selected={[method]}
            onChange={([next]) => next && setMethod(next)}
          />
          <Button
            label={t('ownerBookings.markDeposit')}
            tone="secondary"
            loading={busy}
            onPress={() => onDeposit(method)}
          />
        </View>
      ) : null}
      {deposit?.status === 'paid' ? (
        <View style={styles.group}>
          <Text variant="body" style={{ color: theme.muted }}>
            {t('ownerBookings.depositPaid', {
              amount,
              method: deposit.method ? t(`ownerOrders.method.${deposit.method}`) : '',
            })}
          </Text>
          {mayRefund ? (
            <Button
              label={t('ownerBookings.refund')}
              tone="ghost"
              loading={busy}
              onPress={onRefund}
            />
          ) : null}
        </View>
      ) : null}
      {open ? (
        <View style={styles.row}>
          <Button
            label={t('ownerBookings.seat')}
            tone="secondary"
            loading={busy}
            onPress={onSeat}
          />
          {bookingTiming(booking.startsAt, now) === 'late' ? (
            <Button label={t('ownerBookings.noShow')} tone="secondary" onPress={onNoShow} />
          ) : null}
          <Button
            label={t('ownerBookings.cancel')}
            tone="ghost"
            onPress={() => setConfirming(true)}
          />
        </View>
      ) : null}
      <ConfirmDialog
        visible={confirming}
        title={t('ownerBookings.cancelTitle')}
        message={t('ownerBookings.cancelBody')}
        confirmLabel={t('ownerBookings.cancel')}
        cancelLabel={t('ownerBookings.keep')}
        destructive
        onConfirm={() => {
          setConfirming(false);
          onCancel();
        }}
        onCancel={() => setConfirming(false)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  stack: { gap: tokens.space[4] },
  group: { gap: tokens.space[2] },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: tokens.space[2] },
});
