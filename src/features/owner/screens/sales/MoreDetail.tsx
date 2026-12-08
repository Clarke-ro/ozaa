import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import type { SalesReport } from '@/lib/api/types';
import { pesewas } from '@/lib/brand';
import { formatMoney } from '@/lib/money';
import { tokens } from '@/theme/tokens';
import { Text } from '@/ui/Text';
import { SalesHourStaff } from './SalesHourStaff';
import { SalesMix } from './SalesMix';
import { SalesTax } from './SalesTax';
import { StatCard } from './StatCard';

/**
 * Everything Sales showed before the new layout that the picture has no place for: discounts,
 * refunds, how it was paid, order status, by hour, by staff and tax. Kept under the picture's
 * cards so nothing an owner relied on goes missing.
 */
export function MoreDetail({ report: r, wide }: { report: SalesReport; wide: boolean }) {
  const { t } = useTranslation();
  const money = (amount: number) => formatMoney(pesewas(amount), r.currency);
  return (
    <View style={styles.stack}>
      <Text variant="title" accessibilityRole="header">
        {t('ownerSales.moreDetail')}
      </Text>
      <View style={styles.row}>
        <StatCard
          label={t('ownerSales.stats.discounts')}
          value={money(r.discountsPesewas)}
          note={t('ownerSales.notes.discounts')}
          change={null}
        />
        <StatCard
          label={t('ownerSales.stats.refunds')}
          value={money(r.refundsPesewas ?? 0)}
          note={t('ownerSales.notes.refunds')}
          change={null}
        />
      </View>
      <SalesMix report={r} wide={wide} />
      <SalesHourStaff report={r} wide={wide} />
      <SalesTax report={r} />
    </View>
  );
}

const styles = StyleSheet.create({
  stack: { gap: tokens.owner.controls.headGap + 4 },
  row: { flexDirection: 'row', gap: tokens.owner.controls.listGap + 6 },
});
