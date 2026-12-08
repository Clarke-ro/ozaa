import { StyleSheet, View } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { api } from '@/lib/api';
import { tokens } from '@/theme/tokens';
import { ownerKeys } from '../../data/keys';
import { Chips, Segmented } from '../../kit';

type Where = 'takeaway' | 'table';

/**
 * Where the counter order goes: takeaway (no table) or one of the venue's tables. The contract
 * only knows "a table or none" (OwnerCreateOrderRequest.tableCode), so takeaway reaches the
 * kitchen and Orders as a counter order.
 */
export function OrderWhere({
  venueId,
  tableCode,
  onTable,
}: {
  venueId: string;
  /** Null for takeaway. */
  tableCode: string | null;
  onTable: (code: string | null) => void;
}) {
  const { t } = useTranslation();
  const tables = useQuery({
    queryKey: ownerKeys.tables(venueId),
    queryFn: () => api.ownerListTables(venueId),
    enabled: Boolean(venueId),
  });
  const items = tables.data?.items ?? [];
  // Switching to "At a table" picks the first table, so the choice is never half set.
  const where: Where = tableCode === null ? 'takeaway' : 'table';
  const pick = (next: Where) => onTable(next === 'takeaway' ? null : (items[0]?.code ?? null));

  return (
    <View style={styles.wrap}>
      <Segmented<Where>
        label={t('ownerPos.where')}
        equal
        value={where}
        onChange={pick}
        options={[
          { id: 'takeaway', label: t('ownerPos.takeaway') },
          // A venue with no tables yet can only sell over the counter.
          ...(items.length > 0 ? [{ id: 'table' as const, label: t('ownerPos.atTable') }] : []),
        ]}
      />
      {tableCode !== null ? (
        <Chips<string>
          label={t('ownerPos.whichTable')}
          single
          options={items.map((table) => ({
            id: table.code,
            label: table.label ?? t('ownerOrders.table', { code: table.code }),
          }))}
          selected={[tableCode]}
          onChange={(next) => onTable(next[0] ?? tableCode)}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: tokens.space[3] },
});
