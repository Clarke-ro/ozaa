import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { tokens } from '@/theme/tokens';
import { ChipRow } from '../../kit';
import type { OrderFilter } from '../../desk/orderBoard';

export type OrderLayout = 'board' | 'list';

/**
 * Chips for which orders to show, each with its count. The Board / List switch sits in the page
 * header on wide screens (OrdersScreen).
 */
export function OrdersToolbar({
  filter,
  filters,
  counts,
  onFilter,
}: {
  filter: OrderFilter;
  /** Which chips to show, in order: the board's on wide screens, the stages on phones. */
  filters: readonly OrderFilter[];
  /** Missing until the orders have loaded, so the chips show no numbers. */
  counts?: Record<OrderFilter, number>;
  onFilter: (id: OrderFilter) => void;
}) {
  const { t } = useTranslation();
  return (
    <View style={styles.row}>
      <View style={styles.chips}>
        <ChipRow<OrderFilter>
          label={t('ownerOrders.range.label')}
          value={filter}
          onChange={onFilter}
          items={filters.map((id) => ({
            id,
            label: t(`ownerOrders.tabs.${id}`),
            count: counts?.[id],
          }))}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: tokens.space[3] },
  chips: { flexShrink: 1, minWidth: 0 },
});
