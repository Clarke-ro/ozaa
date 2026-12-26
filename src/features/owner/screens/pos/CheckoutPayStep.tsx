import { Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import {
  Banknote,
  CreditCard,
  Landmark,
  Smartphone,
  SmartphoneNfc,
  type LucideIcon,
} from 'lucide-react-native';
import type { ManualPaymentMethod, Payment } from '@/lib/api/types';
import { pesewas } from '@/lib/brand';
import { formatMoney } from '@/lib/money';
import type { MomoProvider } from '@/lib/phone';
import { tokens } from '@/theme/tokens';
import { Text } from '@/ui/Text';
import { useTheme } from '@/ui/theme';
import { Field } from '../../kit';
import { quickCash } from '../../pos/cash';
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

/**
 * Post-Pay Checkout Step 2 body: compact order-destination summary pill (with "Change" link back
 * to Step 1), payment method tiles (Cash, MoMo Prompt, Card, Bank transfer, MoMo merchant), and
 * either the Cash keypad/change panel or Paystack CounterMomoPanel.
 */
export function CheckoutPayStep({
  whereSummary,
  canChangeWhere,
  onChangeWhere,
  choices,
  method,
  onMethod,
  total,
  currency,
  cashText,
  onCashText,
  change,
  momoPhone,
  momoProvider,
  momoPayment,
  momoWaiting,
  momoSending,
  onMomoPhone,
  onMomoProvider,
}: {
  whereSummary: string;
  canChangeWhere: boolean;
  onChangeWhere: () => void;
  choices: ChargeMethod[];
  method: ChargeMethod;
  onMethod: (next: ChargeMethod) => void;
  total: number;
  currency: string;
  cashText: string;
  onCashText: (next: string) => void;
  change: { ok: true; change: number } | { ok: false; short: number } | null;
  momoPhone: string;
  momoProvider: MomoProvider;
  momoPayment: Payment | null;
  momoWaiting: boolean;
  momoSending: boolean;
  onMomoPhone: (text: string) => void;
  onMomoProvider: (next: MomoProvider) => void;
}) {
  const theme = useTheme();
  const { t } = useTranslation();
  const money = (v: number) => formatMoney(pesewas(v), currency);

  return (
    <View style={styles.wrap}>
      {whereSummary ? (
        <View style={[styles.summaryBar, { backgroundColor: theme.wash, borderColor: theme.line }]}>
          <Text variant="body-strong" numberOfLines={1} style={styles.summaryText}>
            {whereSummary}
          </Text>
          {canChangeWhere ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t('ownerPos.changeWhere')}
              onPress={onChangeWhere}
              hitSlop={8}
              style={styles.changeBtn}
            >
              <Text
                variant="caption"
                style={{ color: theme.badgeInk, fontFamily: theme.fonts.strong }}
              >
                {t('ownerPos.changeWhere')}
              </Text>
            </Pressable>
          ) : null}
        </View>
      ) : null}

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
              onPress={() => onMethod(m)}
              style={[
                styles.method,
                {
                  borderColor: on ? theme.ink : theme.line,
                  borderWidth: on ? 2 : 1,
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
          sending={momoSending}
          onProvider={onMomoProvider}
          onPhone={onMomoPhone}
        />
      ) : null}

      {method === 'cash' ? (
        <>
          <Field
            icon={Banknote}
            label={t('ownerPos.cashIn')}
            value={cashText}
            onChangeText={onCashText}
            placeholder={money(total)}
            keyboardType="decimal-pad"
          />
          <View style={styles.quick}>
            {quickCash(pesewas(total)).map((amount, i) => (
              <Pressable
                key={amount}
                accessibilityRole="button"
                onPress={() => onCashText(String(amount / 100))}
                style={[styles.chip, { borderColor: theme.line }]}
              >
                <Text variant="body-strong">{i === 0 ? t('ownerPos.exact') : money(amount)}</Text>
              </Pressable>
            ))}
          </View>
          <Keypad onKey={(key) => onCashText(pressKey(cashText, key))} />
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
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: tokens.space[3] },
  summaryBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: tokens.space[3],
    paddingVertical: tokens.space[2],
    borderRadius: tokens.owner.controls.radius,
    borderWidth: StyleSheet.hairlineWidth,
    gap: tokens.space[2],
  },
  summaryText: { flex: 1, minWidth: 0 },
  changeBtn: { minHeight: 28, justifyContent: 'center', paddingHorizontal: 4 },
  methods: { flexDirection: 'row', flexWrap: 'wrap', gap: tokens.space[2] },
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
