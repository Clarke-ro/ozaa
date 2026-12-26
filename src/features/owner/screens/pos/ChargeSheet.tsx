import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { api } from '@/lib/api';
import type {
  ManualPaymentMethod,
  OnlineFulfilment,
  Order,
  OrderLineInput,
} from '@/lib/api/types';
import { pesewas } from '@/lib/brand';
import { formatMoney, parseMoneyInput } from '@/lib/money';
import { parseGhanaPhone, type MomoProvider } from '@/lib/phone';
import { tokens } from '@/theme/tokens';
import { Button } from '@/ui/Button';
import { useTheme } from '@/ui/theme';
import { ownerKeys } from '../../data/keys';
import { ModalSheet } from '../../kit';
import { changeFor } from '../../pos/cash';
import {
  orderWhereSummary,
  validateOrderWhere,
  type DeliveryDraft,
  type OrderKind,
  type OrderWhereCheck,
  type OrderWhereError,
} from '../../pos/orderWhere';
import type { SaleTotals } from '../../pos/saleTotals';
import { CheckoutPayStep, type ChargeMethod } from './CheckoutPayStep';
import { OrderWhere } from './OrderWhere';
import { SaleTotalsBlock } from './SaleTotalsBlock';
import { useChargeFlow, type Paid } from './useChargeFlow';

export type { ChargeMethod, Paid };

/**
 * 2-step Post-Pay Checkout modal opened when staff click "Pay <Total>":
 * Step 1: Configure order destination (At a table, Takeaway, Online pickup, or Delivery) + live
 *         total with delivery fee, or "Send to kitchen" (unpaid).
 * Step 2: Select payment method (Cash + keypad, Paystack MoMo Prompt, Card, Bank transfer, MoMo
 *         merchant) and collect payment -> ReceiptSheet.
 */
export function ChargeSheet({
  venueId,
  clientOrderId,
  lines,
  note,
  promoCode,
  count,
  totals,
  pricesIncludeTax,
  orderKind,
  tableCode,
  delivery,
  methods,
  onlineMomo = false,
  currency,
  sending,
  savedOrder = null,
  momoAttempt = 0,
  onOrderCreated,
  onMomoAttempt,
  onOrderKind,
  onTable,
  onDelivery,
  onSendToKitchen,
  onPaid,
  onClose,
}: {
  venueId: string;
  clientOrderId: string;
  lines: OrderLineInput[];
  note: string;
  promoCode?: string | null;
  count: number;
  totals: SaleTotals;
  pricesIncludeTax: boolean;
  orderKind: OrderKind;
  tableCode: string | null;
  delivery: DeliveryDraft;
  methods: ManualPaymentMethod[];
  onlineMomo?: boolean;
  currency: string;
  sending: boolean;
  /** Preserved across close/reopen once ownerCreateOrder succeeds so retries never pay a stale order. */
  savedOrder?: Order | null;
  /** Preserved across close/reopen so Paystack MoMo retries always use a fresh idempotency key. */
  momoAttempt?: number;
  onOrderCreated?: (order: Order) => void;
  onMomoAttempt?: (attempt: number) => void;
  onOrderKind: (next: Exclude<OrderKind, null>) => void;
  onTable: (code: string | null) => void;
  onDelivery: (next: DeliveryDraft) => void;
  onSendToKitchen: (where: { tableCode: string | null; fulfilment?: OnlineFulfilment }) => void;
  onPaid: (paid: Paid) => void;
  onClose: () => void;
}) {
  const theme = useTheme();
  const { t } = useTranslation();
  const money = (v: number) => formatMoney(pesewas(v), currency);

  const tables = useQuery({
    queryKey: ownerKeys.tables(venueId),
    queryFn: () => api.ownerListTables(venueId),
    enabled: Boolean(venueId),
  });
  const tableItems = tables.data?.items ?? [];

  const choices: ChargeMethod[] = onlineMomo
    ? [methods[0] ?? 'cash', 'online_momo', ...methods.slice(1)]
    : methods;
  const [localSaved, setLocalSaved] = useState<Order | null>(savedOrder);
  const [localAttempt, setLocalAttempt] = useState(momoAttempt);
  const activeSaved = savedOrder ?? localSaved;
  const activeAttempt = onMomoAttempt ? momoAttempt : localAttempt;

  const [step, setStep] = useState<'where' | 'pay'>(activeSaved ? 'pay' : 'where');
  const [whereError, setWhereError] = useState<OrderWhereError | null>(null);
  const [method, setMethod] = useState<ChargeMethod>(choices[0] ?? 'cash');
  const [cashText, setCashText] = useState('');
  const [momoPhone, setMomoPhone] = useState('');
  const [momoProvider, setMomoProvider] = useState<MomoProvider>('mtn');

  const rawCheck = validateOrderWhere(orderKind, tableCode, delivery);
  const noTables = tables.isSuccess && tableItems.length === 0;
  const whereCheck: OrderWhereCheck =
    noTables && orderKind === 'table' ? { ok: false, reason: 'kind' } : rawCheck;

  const total = activeSaved?.totalPesewas ?? totals.totalPesewas;
  const tendered = method === 'cash' ? (parseMoneyInput(cashText) ?? pesewas(total)) : null;
  const change = tendered === null ? null : changeFor(pesewas(total), tendered);
  const parsedPhone = parseGhanaPhone(momoPhone);

  const flow = useChargeFlow({
    venueId,
    clientOrderId,
    lines,
    note,
    promoCode,
    whereCheck,
    method,
    cashText,
    parsedPhone,
    momoProvider,
    savedOrder: activeSaved,
    momoAttempt: activeAttempt,
    onOrderCreated: (order) => {
      setLocalSaved(order);
      onOrderCreated?.(order);
    },
    onMomoAttempt: (attempt) => {
      setLocalAttempt(attempt);
      onMomoAttempt?.(attempt);
    },
    onPaid,
  });

  const whereSummary = orderWhereSummary(orderKind, tableCode, delivery, {
    takeaway: t('ownerPos.takeaway'),
    pickup: t('ownerPos.pickup'),
    delivery: t('ownerPos.delivery'),
    table: (code) =>
      tableItems.find((tb) => tb.code === code)?.label ?? t('ownerOrders.table', { code }),
  });

  const handlePhoneChange = (text: string) => {
    setMomoPhone(text);
    const detected = parseGhanaPhone(text)?.provider;
    if (detected) setMomoProvider(detected);
  };

  const continueToPay = () => {
    if (!whereCheck.ok) {
      setWhereError(whereCheck.reason);
      return;
    }
    setWhereError(null);
    setStep('pay');
  };

  const sendUnpaid = () => {
    if (!whereCheck.ok) {
      setWhereError(whereCheck.reason);
      return;
    }
    setWhereError(null);
    onSendToKitchen({ tableCode: whereCheck.tableCode, fulfilment: whereCheck.fulfilment });
  };

  const isMomo = method === 'online_momo';
  const busy = isMomo ? flow.startMomo.isPending || flow.momoWaiting : flow.payManual.isPending;
  const ctaDisabled = isMomo
    ? !parsedPhone || flow.momoWaiting
    : change !== null && !change.ok;
  const ctaLabel = isMomo
    ? flow.momoWaiting
      ? t('ownerPos.momoWaiting')
      : t('ownerPos.sendMomo')
    : t('ownerPos.markPaid');

  return (
    <ModalSheet
      visible
      // Keep the sheet open while a payment request or MoMo poll is active so polling never orphans.
      onClose={busy ? () => undefined : onClose}
      maxWidth={520}
      title={
        step === 'where'
          ? t('ownerPos.checkoutTitle')
          : t('ownerPos.chargeTitle', { total: money(total) })
      }
      subtitle={t('ownerPos.chargeLead', { count })}
      footer={
        step === 'where' ? (
          <>
            <Button
              tone="secondary"
              label={t('ownerPos.send')}
              accessibilityHint={t('ownerPos.sendHint')}
              loading={sending}
              onPress={sendUnpaid}
              style={styles.flex}
            />
            <Button
              label={t('ownerPos.continueToPay')}
              disabled={sending}
              onPress={continueToPay}
              style={styles.primaryWide}
            />
          </>
        ) : (
          <Button
            label={ctaLabel}
            style={styles.flex}
            loading={busy}
            disabled={ctaDisabled}
            onPress={() => (isMomo ? flow.startMomo.mutate() : flow.payManual.mutate())}
          />
        )
      }
    >
      {step === 'where' ? (
        <View style={styles.stepWrap}>
          <OrderWhere
            venueId={venueId}
            kind={orderKind}
            tableCode={tableCode}
            delivery={delivery}
            currency={currency}
            error={whereError}
            onKind={(next) => {
              onOrderKind(next);
              setWhereError(null);
            }}
            onTable={(code) => {
              onTable(code);
              setWhereError(null);
            }}
            onDelivery={(next) => {
              onDelivery(next);
              setWhereError(null);
            }}
          />

          <View
            style={[
              styles.totalsBox,
              { borderColor: theme.line, backgroundColor: theme.surface },
            ]}
          >
            <SaleTotalsBlock
              totals={totals}
              totalPesewas={total}
              pricesIncludeTax={pricesIncludeTax}
              currency={currency}
              borderedTotal
            />
          </View>
        </View>
      ) : (
        <CheckoutPayStep
          whereSummary={whereSummary}
          canChangeWhere={!activeSaved && !flow.momoWaiting}
          onChangeWhere={() => setStep('where')}
          choices={choices}
          method={method}
          onMethod={(next) => {
            setMethod(next);
            if (next !== 'online_momo') flow.setMomoPayment(null);
          }}
          total={total}
          currency={currency}
          cashText={cashText}
          onCashText={setCashText}
          change={change}
          momoPhone={momoPhone}
          momoProvider={momoProvider}
          momoPayment={flow.momoPayment}
          momoWaiting={flow.momoWaiting}
          momoSending={flow.startMomo.isPending}
          onMomoPhone={handlePhoneChange}
          onMomoProvider={setMomoProvider}
        />
      )}
    </ModalSheet>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  primaryWide: { flex: 1.4 },
  stepWrap: { gap: tokens.space[4] },
  totalsBox: {
    padding: tokens.space[3],
    borderRadius: tokens.owner.controls.radius,
    borderWidth: StyleSheet.hairlineWidth,
  },
});
