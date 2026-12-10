import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Banknote, CreditCard, Landmark, Smartphone, type LucideIcon } from 'lucide-react-native';
import { api } from '@/lib/api';
import type { ManualPaymentMethod, Order, OrderLineInput } from '@/lib/api/types';
import { pesewas } from '@/lib/brand';
import { formatMoney, parseMoneyInput } from '@/lib/money';
import { tokens } from '@/theme/tokens';
import { Button } from '@/ui/Button';
import { Text } from '@/ui/Text';
import { useTheme } from '@/ui/theme';
import { ownerKeys } from '../../data/keys';
import { Field, ModalSheet, toast } from '../../kit';
import { changeFor, quickCash } from '../../pos/cash';
import { pressKey } from '../../pos/keypad';
import { Keypad } from './Keypad';

// One icon per way to pay, so the tiles read at a glance on a busy counter.
const METHOD_ICON: Record<ManualPaymentMethod, LucideIcon> = {
  cash: Banknote,
  card_machine: CreditCard,
  bank_transfer: Landmark,
  momo_merchant: Smartphone,
};

export type Paid = { order: Order; method: ManualPaymentMethod; tenderedPesewas: number | null };

/**
 * Collect payment (Register v2): how they paid as tiles, and for cash what was handed over (typed,
 * a quick amount, or the pad) and the change. Mark paid sends the counter order, then marks it paid. Both calls carry keys made once per order,
 * so a retry after a dropped connection never makes a second order or a second payment.
 */
export function ChargeSheet({
  venueId,
  clientOrderId,
  lines,
  note,
  tableCode,
  promoCode,
  count,
  estimatePesewas,
  methods,
  currency,
  onPaid,
  onClose,
}: {
  venueId: string;
  clientOrderId: string;
  lines: OrderLineInput[];
  note: string;
  /** Null for takeaway. */
  tableCode: string | null;
  promoCode?: string | null;
  count: number;
  estimatePesewas: number;
  methods: ManualPaymentMethod[];
  currency: string;
  onPaid: (paid: Paid) => void;
  onClose: () => void;
}) {
  const theme = useTheme();
  const { t } = useTranslation();
  const client = useQueryClient();
  const money = (v: number) => formatMoney(pesewas(v), currency);
  const [method, setMethod] = useState<ManualPaymentMethod>(methods[0] ?? 'cash');
  const [cashText, setCashText] = useState('');
  // Kept once the order is saved, so a failed "mark paid" retries only that step.
  const [saved, setSaved] = useState<Order | null>(null);
  const total = saved?.totalPesewas ?? estimatePesewas;
  const tendered = method === 'cash' ? (parseMoneyInput(cashText) ?? pesewas(total)) : null;
  const change = tendered === null ? null : changeFor(pesewas(total), tendered);

  const pay = useMutation({
    mutationFn: async () => {
      const order =
        saved ??
        (await api.ownerCreateOrder(
          venueId,
          {
            clientOrderId,
            lines,
            tableCode,
            note: note.trim() || undefined,
            ...(promoCode ? { promoCode } : {}),
          },
          { idempotencyKey: clientOrderId },
        ));
      setSaved(order);
      try {
        return await api.ownerRecordManualPayment(
          order.id,
          { method },
          { idempotencyKey: `${clientOrderId}-paid` },
        );
      } catch {
        throw new PaidFailed(order.number);
      }
    },
    onSuccess: (order) => {
      void client.invalidateQueries({ queryKey: ownerKeys.orders(venueId) });
      void client.invalidateQueries({ queryKey: ownerKeys.sales(venueId) });
      void client.invalidateQueries({ queryKey: ownerKeys.floor(venueId) });
      onPaid({ order, method, tenderedPesewas: tendered });
    },
    onError: (error) =>
      toast.error(
        error instanceof PaidFailed
          ? t('ownerPos.paidFailed', { number: error.number })
          : t('ownerPos.failed'),
      ),
  });

  return (
    <ModalSheet
      visible
      onClose={onClose}
      maxWidth={520}
      title={t('ownerPos.chargeTitle', { total: money(total) })}
      subtitle={t('ownerPos.chargeLead', { count })}
      footer={
        <Button
          label={t('ownerPos.markPaid')}
          style={styles.flex}
          loading={pay.isPending}
          disabled={change !== null && !change.ok}
          onPress={() => pay.mutate()}
        />
      }
    >
      <Text variant="body-strong">{t('ownerPos.how')}</Text>
      <View style={styles.methods} accessibilityRole="radiogroup">
        {methods.map((m) => {
          const on = m === method;
          const Icon = METHOD_ICON[m];
          return (
            <Pressable
              key={m}
              accessibilityRole="radio"
              aria-checked={on}
              accessibilityLabel={t(`ownerOrders.method.${m}`)}
              onPress={() => setMethod(m)}
              style={[
                styles.method,
                {
                  borderColor: on ? theme.ink : theme.line,
                  borderWidth: on ? 2 : 1,
                  // The thicker edge must not make the picked tile jump.
                  padding: on ? tokens.space[3] - 1 : tokens.space[3],
                },
              ]}
            >
              <Icon size={22} color={on ? theme.ink : theme.muted} />
              <Text variant={on ? 'body-strong' : 'body'} numberOfLines={1}>
                {t(`ownerOrders.method.${m}`)}
              </Text>
            </Pressable>
          );
        })}
      </View>
      {method === 'cash' ? (
        <>
          <Field
            label={t('ownerPos.cashIn')}
            value={cashText}
            onChangeText={setCashText}
            placeholder={money(total)}
            keyboardType="decimal-pad"
          />
          <View style={styles.quick}>
            {quickCash(pesewas(total)).map((amount, i) => (
              <Pressable
                key={amount}
                accessibilityRole="button"
                onPress={() => setCashText(String(amount / 100))}
                style={[styles.chip, { borderColor: theme.line }]}
              >
                <Text variant="body-strong">{i === 0 ? t('ownerPos.exact') : money(amount)}</Text>
              </Pressable>
            ))}
          </View>
          <Keypad onKey={(key) => setCashText((text) => pressKey(text, key))} />
          {change ? (
            <View style={[styles.change, { backgroundColor: theme.wash }]}>
              <Text variant="body-strong" style={!change.ok && { color: theme.error }}>
                {change.ok
                  ? t('ownerPos.change')
                  : t('ownerPos.short', { amount: money(change.short) })}
              </Text>
              {change.ok ? <Text variant="title">{money(change.change)}</Text> : null}
            </View>
          ) : null}
        </>
      ) : null}
    </ModalSheet>
  );
}

class PaidFailed extends Error {
  constructor(readonly number: number) {
    super('paid_failed');
  }
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  methods: { flexDirection: 'row', flexWrap: 'wrap', gap: tokens.space[2] },
  // Four tiles a row on a wide sheet, two on a phone.
  method: {
    flexGrow: 1,
    flexBasis: '22%',
    minWidth: 104,
    minHeight: 72,
    alignItems: 'center',
    justifyContent: 'center',
    gap: tokens.space[1],
    borderRadius: tokens.owner.controls.radius,
  },
  quick: { flexDirection: 'row', flexWrap: 'wrap', gap: tokens.space[2] },
  chip: {
    minHeight: tokens.touchTarget,
    justifyContent: 'center',
    paddingHorizontal: tokens.space[4],
    borderRadius: tokens.owner.controls.radius,
    borderWidth: 1,
  },
  change: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: tokens.space[4],
    borderRadius: tokens.owner.controls.radius,
  },
});
