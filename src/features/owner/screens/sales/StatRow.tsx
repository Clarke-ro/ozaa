import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import type { SalesReport } from '@/lib/api/types';
import { pesewas } from '@/lib/brand';
import { formatMoney } from '@/lib/money';
import { tokens } from '@/theme/tokens';
import { percentChange } from '../../desk/salesCompare';
import { StatCard } from './StatCard';

/**
 * The four figures at the top of Sales (Clarke's picture): total sales, orders and average
 * order, each against the period before, then how much sales grew. Four across on wide
 * screens, two by two on phones.
 */
export function StatRow({
  report: r,
  vsLabel,
  wide,
}: {
  report: SalesReport;
  vsLabel: string;
  wide: boolean;
}) {
  const { t } = useTranslation();
  const money = (amount: number) => formatMoney(pesewas(amount), r.currency);
  const p = r.previous;
  const change = (now: number, before: number | undefined) =>
    before === undefined ? null : percentChange(now, before);
  const growth = change(r.valuePesewas, p?.valuePesewas);
  const cards = [
    {
      key: 'total',
      label: t('ownerSales.stats.total'),
      value: money(r.valuePesewas),
      change: growth,
    },
    {
      key: 'orders',
      label: t('ownerSales.stats.orders'),
      value: String(r.orderCount),
      change: change(r.orderCount, p?.orderCount),
    },
    {
      key: 'average',
      label: t('ownerSales.stats.average'),
      value: money(r.avgPesewas),
      change: change(r.avgPesewas, p?.avgPesewas),
    },
  ].map(({ key, ...c }) => <StatCard key={key} {...c} note={vsLabel} small={!wide} />);
  // Growth is itself the change, so it has no pill: the note says what it was before.
  const growthCard = (
    <StatCard
      key="growth"
      label={t('ownerSales.stats.growth')}
      value={growth === null ? '–' : `${growth > 0 ? '+' : ''}${growth}%`}
      note={p ? t('ownerSales.before', { amount: money(p.valuePesewas) }) : vsLabel}
      change={null}
      small={!wide}
    />
  );
  const all = [...cards, growthCard];
  if (wide) return <View style={styles.row}>{all}</View>;
  return (
    <View style={styles.stack}>
      <View style={styles.row}>{all.slice(0, 2)}</View>
      <View style={styles.row}>{all.slice(2)}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: tokens.owner.controls.listGap + 6 },
  stack: { gap: tokens.owner.controls.listGap + 6 },
});
