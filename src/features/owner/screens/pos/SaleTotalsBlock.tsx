import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { pesewas } from '@/lib/brand';
import { formatMoney } from '@/lib/money';
import { Text } from '@/ui/Text';
import { useTheme } from '@/ui/theme';
import type { SaleTotals } from '../../pos/saleTotals';

/**
 * Shared money breakdown for Current Sale and Checkout Step 1:
 * Subtotal, optional Discount, optional Ghana E-VAT lines (VAT 15% + NHIL 2.5% + GETFund 2.5%
 * only when the venue has tax enabled), optional Delivery fee, and bold Total.
 */
export function SaleTotalsBlock({
  totals,
  totalPesewas,
  pricesIncludeTax,
  currency,
  borderedTotal = false,
}: {
  totals: SaleTotals;
  /** Overrides totals.totalPesewas once an order has been created on the server. */
  totalPesewas?: number;
  pricesIncludeTax: boolean;
  currency: string;
  /** Adds a subtle divider above the Total row (used inside Checkout Step 1 summary box). */
  borderedTotal?: boolean;
}) {
  const theme = useTheme();
  const { t } = useTranslation();
  const money = (amount: number) => formatMoney(pesewas(amount), currency);
  const shownTotal = totalPesewas ?? totals.totalPesewas;

  return (
    <View style={styles.wrap}>
      <View style={styles.row}>
        <Text variant="caption" style={{ color: theme.muted }}>
          {t('ownerPos.subtotal')}
        </Text>
        <Text variant="caption" style={[styles.num, { color: theme.text }]}>
          {money(totals.subtotalPesewas)}
        </Text>
      </View>

      {totals.discountPesewas > 0 ? (
        <View style={styles.row}>
          <Text variant="caption" style={{ color: theme.muted }}>
            {t('ownerPos.discount')}
          </Text>
          <Text variant="caption" style={[styles.num, { color: theme.muted }]}>
            −{money(totals.discountPesewas)}
          </Text>
        </View>
      ) : null}

      {totals.tax.lines.map((taxLine) => (
        <View key={taxLine.code} style={styles.row}>
          <Text variant="caption" style={{ color: theme.muted }}>
            {pricesIncludeTax
              ? t('ownerPos.taxIncluded', { label: taxLine.label })
              : taxLine.label}
          </Text>
          <Text variant="caption" style={[styles.num, { color: theme.muted }]}>
            {money(taxLine.amountPesewas)}
          </Text>
        </View>
      ))}

      {totals.deliveryFeePesewas > 0 ? (
        <View style={styles.row}>
          <Text variant="caption" style={{ color: theme.muted }}>
            {t('ownerPos.deliveryFee')}
          </Text>
          <Text variant="caption" style={[styles.num, { color: theme.text }]}>
            {money(totals.deliveryFeePesewas)}
          </Text>
        </View>
      ) : null}

      <View
        style={[
          styles.totalRow,
          borderedTotal && [styles.totalDivider, { borderTopColor: theme.line }],
        ]}
      >
        <Text style={[styles.totalLabel, { color: theme.text, fontFamily: theme.fonts.strong }]}>
          {t('ownerPos.total')}
        </Text>
        <Text
          style={[
            borderedTotal ? styles.totalValueCompact : styles.totalValue,
            styles.num,
            { color: theme.text, fontFamily: theme.fonts.strong },
          ]}
        >
          {money(shownTotal)}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 8 },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  totalRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'baseline',
    paddingTop: 4,
    paddingBottom: 4,
  },
  totalDivider: {
    paddingTop: 8,
    marginTop: 2,
    paddingBottom: 0,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  totalLabel: { fontSize: 16, lineHeight: 22 },
  totalValue: { fontSize: 22, lineHeight: 28 },
  totalValueCompact: { fontSize: 18, lineHeight: 24 },
  num: { fontVariant: ['tabular-nums'] },
});
