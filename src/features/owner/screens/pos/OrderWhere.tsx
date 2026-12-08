import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { ChevronDown, ChevronUp } from 'lucide-react-native';
import { api } from '@/lib/api';
import { tokens } from '@/theme/tokens';
import { PressableScale } from '@/ui/PressableScale';
import { Text } from '@/ui/Text';
import { useTheme } from '@/ui/theme';
import { ownerKeys } from '../../data/keys';
import { Chips, Segmented } from '../../kit';

type Where = 'takeaway' | 'table';

/**
 * Where the counter order goes: takeaway (no table) or one of the venue's tables. The table is
 * one line with ⌄; it opens the full list (scrolling, for a venue with 100 tables) and closes
 * again as soon as a table is picked (Clarke, 8 Dec 2026). The contract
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
  const theme = useTheme();
  const [open, setOpen] = useState(false);
  const tables = useQuery({
    queryKey: ownerKeys.tables(venueId),
    queryFn: () => api.ownerListTables(venueId),
    enabled: Boolean(venueId),
  });
  const items = tables.data?.items ?? [];
  // Switching to "At a table" picks the first table, so the choice is never half set.
  const where: Where = tableCode === null ? 'takeaway' : 'table';
  const pick = (next: Where) => onTable(next === 'takeaway' ? null : (items[0]?.code ?? null));
  const labelOf = (code: string) =>
    items.find((table) => table.code === code)?.label ?? t('ownerOrders.table', { code });
  const Chevron = open ? ChevronUp : ChevronDown;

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
        <PressableScale
          accessibilityRole="button"
          accessibilityLabel={t('ownerPos.changeTable', { table: labelOf(tableCode) })}
          aria-expanded={open}
          onPress={() => setOpen(!open)}
          style={[styles.select, { borderColor: theme.line, backgroundColor: theme.surface }]}
        >
          <Text variant="body-strong">{labelOf(tableCode)}</Text>
          <Chevron size={20} color={theme.muted} />
        </PressableScale>
      ) : null}
      {tableCode !== null && open ? (
        <ScrollView style={styles.list} nestedScrollEnabled>
          <Chips<string>
            label={t('ownerPos.whichTable')}
            single
            options={items.map((table) => ({
              id: table.code,
              label: table.label ?? t('ownerOrders.table', { code: table.code }),
            }))}
            selected={[tableCode]}
            onChange={(next) => {
              onTable(next[0] ?? tableCode);
              setOpen(false);
            }}
          />
        </ScrollView>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: tokens.space[3] },
  select: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: tokens.owner.controls.height,
    paddingHorizontal: tokens.space[4],
    borderWidth: 1,
    borderRadius: tokens.owner.controls.radius,
  },
  // About four rows of tables; more scroll inside.
  list: { maxHeight: 200 },
});
