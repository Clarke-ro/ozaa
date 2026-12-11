import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import {
  Banknote,
  CreditCard,
  Landmark,
  Smartphone,
  SmartphoneNfc,
  type LucideIcon,
} from 'lucide-react-native';
import { api } from '@/lib/api';
import type {
  ManualPaymentMethod,
  OnlineFulfilment,
  Order,
  OrderLineInput,
  Payment,
} from '@/lib/api/types';
import { pesewas } from '@/lib/brand';
import { formatMoney, parseMoneyInput } from '@/lib/money';
import { parseGhanaPhone, type MomoProvider } from '@/lib/phone';
import { tokens } from '@/theme/tokens';
import { Button } from '@/ui/Button';
import { Text } from '@/ui/Text';
import { useTheme } from '@/ui/theme';
import { ownerKeys } from '../../data/keys';
import { Field, ModalSheet, toast } from '../../kit';
import { changeFor, quickCash } from '../../pos/cash';
import { pressKey } from '../../pos/keypad';
import { CounterMomoPanel } from './CounterMomoPanel';
import { Keypad } from './Keypad';

export type ChargeMethod = ManualPaymentMethod | 'online_momo';

const METHOD_ICON: Record<ChargeMethod, LucideIcon> = {
  cash: Banknote,
  online_momo: SmartphoneNfc,
  card_machine: CreditCard,
  bank_transfer: Landmark,
  momo_merchant: Smartphone,
};

export type Paid = { order: Order; method: ChargeMethod; tenderedPesewas: number | null };

/**
 * Collect payment (Register v2): clean monochrome payment tiles (Cash, MoMo Prompt via Paystack,
 * Card machine, Bank transfer, MoMo merchant). Supports cash change keypad and live Paystack MoMo
 * approval prompts directly from the counter.
 */
export function ChargeSheet({
  venueId,
  clientOrderId,
  lines,
  note,
  tableCode,
  fulfilment,
  promoCode,
  count,
  estimatePesewas,
  methods,
  onlineMomo = false,
  currency,
  onPaid,
  onClose,
}: {
  venueId: string;
  clientOrderId: string;
  lines: OrderLineInput[];
  note: string;
  /** Null for takeaway or delivery. */
  tableCode: string | null;
  fulfilment?: OnlineFulfilment;
  promoCode?: string | null;
  count: number;
  estimatePesewas: number;
  methods: ManualPaymentMethod[];
  /** True when the venue has connected Paystack keys and can send MoMo prompts. */
  onlineMomo?: boolean;
  currency: string;
  onPaid: (paid: Paid) => void;
  onClose: () => void;
}) {
  const theme = useTheme();
  const { t } = useTranslation();
  const client = useQueryClient();
  const money = (v: number) => formatMoney(pesewas(v), currency);
  const choices: ChargeMethod[] = onlineMomo
    ? [methods[0] ?? 'cash', 'online_momo', ...methods.slice(1)]
    : methods;
  const [method, setMethod] = useState<ChargeMethod>(choices[0] ?? 'cash');
  const [cashText, setCashText] = useState('');
  const [momoPhone, setMomoPhone] = useState('');
  const [momoProvider, setMomoProvider] = useState<MomoProvider>('mtn');
  const [momoPayment, setMomoPayment] = useState<Payment | null>(null);
  const [momoAttempt, setMomoAttempt] = useState(0);
  // Kept once the order is saved, so a failed payment retries only the payment step.
  const [saved, setSaved] = useState<Order | null>(null);

  const total = saved?.totalPesewas ?? estimatePesewas;
  const tendered = method === 'cash' ? (parseMoneyInput(cashText) ?? pesewas(total)) : null;
  const change = tendered === null ? null : changeFor(pesewas(total), tendered);
  const parsedPhone = parseGhanaPhone(momoPhone);
  const momoWaiting =
    momoPayment !== null &&
    (momoPayment.status === 'pending' ||
      momoPayment.status === 'pay_offline' ||
      momoPayment.status === 'open_url');

  const handlePhoneChange = (text: string) => {
    setMomoPhone(text);
    const detected = parseGhanaPhone(text)?.provider;
    if (detected) setMomoProvider(detected);
  };

  const ensureOrder = async (): Promise<Order> => {
    if (saved) return saved;
    const order = await api.ownerCreateOrder(
      venueId,
      {
        clientOrderId,
        lines,
        tableCode,
        note: note.trim() || undefined,
        ...(fulfilment ? { fulfilment } : {}),
        ...(promoCode ? { promoCode } : {}),
      },
      { idempotencyKey: clientOrderId },
    );
    setSaved(order);
    return order;
  };

  const payManual = useMutation({
    mutationFn: async () => {
      if (method === 'online_momo') throw new Error('use_momo');
      const order = await ensureOrder();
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

  const startMomo = useMutation({
    mutationFn: async () => {
      if (!parsedPhone) throw new Error('bad_phone');
      const order = await ensureOrder();
      const attempt = momoAttempt + 1;
      setMomoAttempt(attempt);
      const payment = await api.ownerStartCounterMomo(
        order.id,
        { phone: parsedPhone.phone, provider: momoProvider },
        { idempotencyKey: `${clientOrderId}-momo-${attempt}` },
      );
      return { order, payment };
    },
    onSuccess: ({ order, payment }) => {
      setMomoPayment(payment);
      if (payment.status === 'succeeded') {
        void client.invalidateQueries({ queryKey: ownerKeys.orders(venueId) });
        void client.invalidateQueries({ queryKey: ownerKeys.sales(venueId) });
        void client.invalidateQueries({ queryKey: ownerKeys.floor(venueId) });
        onPaid({
          order: {
            ...order,
            paidPesewas: order.totalPesewas,
            paymentStatus: 'paid',
            paymentMethod: 'online_momo',
          },
          method: 'online_momo',
          tenderedPesewas: null,
        });
      }
    },
    onError: () => toast.error(t('ownerPos.momoFailed')),
  });

  // Poll live Paystack status while the customer approves the MoMo prompt on their phone.
  useEffect(() => {
    if (!momoWaiting || !momoPayment) return;
    let active = true;
    const timer = setInterval(() => {
      void api
        .ownerGetPayment(momoPayment.reference)
        .then((next) => {
          if (!active) return;
          setMomoPayment(next);
          if (next.status === 'succeeded' && saved) {
            void client.invalidateQueries({ queryKey: ownerKeys.orders(venueId) });
            void client.invalidateQueries({ queryKey: ownerKeys.sales(venueId) });
            void client.invalidateQueries({ queryKey: ownerKeys.floor(venueId) });
            onPaid({
              order: {
                ...saved,
                paidPesewas: saved.totalPesewas,
                paymentStatus: 'paid',
                paymentMethod: 'online_momo',
              },
              method: 'online_momo',
              tenderedPesewas: null,
            });
          }
        })
        .catch(() => undefined);
    }, 2_500);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [momoWaiting, momoPayment, saved, venueId, client, onPaid]);

  const isMomo = method === 'online_momo';
  const busy = isMomo ? startMomo.isPending || momoWaiting : payManual.isPending;
  const ctaDisabled = isMomo ? !parsedPhone || momoWaiting : change !== null && !change.ok;
  const ctaLabel = isMomo
    ? momoWaiting
      ? t('ownerPos.momoWaiting')
      : t('ownerPos.sendMomo')
    : t('ownerPos.markPaid');

  return (
    <ModalSheet
      visible
      onClose={onClose}
      maxWidth={520}
      title={t('ownerPos.chargeTitle', { total: money(total) })}
      subtitle={t('ownerPos.chargeLead', { count })}
      footer={
        <Button
          label={ctaLabel}
          style={styles.flex}
          loading={busy}
          disabled={ctaDisabled}
          onPress={() => (isMomo ? startMomo.mutate() : payManual.mutate())}
        />
      }
    >
      <Text variant="body-strong">{t('ownerPos.how')}</Text>
      <View style={styles.methods} accessibilityRole="radiogroup">
        {choices.map((m) => {
          const on = m === method;
          const Icon = METHOD_ICON[m];
          return (
            <Pressable
              key={m}
              accessibilityRole="radio"
              aria-checked={on}
              accessibilityLabel={t(`ownerOrders.method.${m}`)}
              disabled={momoWaiting}
              onPress={() => {
                setMethod(m);
                if (m !== 'online_momo') setMomoPayment(null);
              }}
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
      {method === 'online_momo' ? (
        <CounterMomoPanel
          provider={momoProvider}
          phoneText={momoPhone}
          payment={momoPayment}
          sending={startMomo.isPending}
          onProvider={setMomoProvider}
          onPhone={handlePhoneChange}
        />
      ) : null}
      {method === 'cash' ? (
        <>
          <Field
            icon={Banknote}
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
  // Clean 2-column grid matching the v2 ChargeSheet layout.
  method: {
    flexGrow: 1,
    flexBasis: '46%',
    minWidth: 120,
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
