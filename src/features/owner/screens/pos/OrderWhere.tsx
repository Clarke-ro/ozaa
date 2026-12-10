import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { ChevronDown, ChevronUp } from 'lucide-react-native';
import { api } from '@/lib/api';
import { pesewas } from '@/lib/brand';
import { formatMoney } from '@/lib/money';
import { tokens } from '@/theme/tokens';
import { PressableScale } from '@/ui/PressableScale';
import { Text } from '@/ui/Text';
import { useTheme } from '@/ui/theme';
import { ownerKeys } from '../../data/keys';
import { Chips, Segmented } from '../../kit';
import { openTabPesewasFor } from '../../pos/counterPromo';

type Where = 'takeaway' | 'table';

/**
 * Where the counter order goes: takeaway (no table) or one of the venue's tables. The table is
 * one sleek pill with ⌄; when that table already has an unpaid bill, it shows a subtle orange dot
 * and "Open tab · GH₵X" on the right (v2 POS design).
 */
export function OrderWhere({
  venueId,
  tableCode,
  currency,
  onTable,
}: {
  venueId: string;
  /** Null for takeaway. */
  tableCode: string | null;
  currency: string;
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
  const floor = useQuery({
    queryKey: ownerKeys.floor(venueId),
    queryFn: () => api.ownerGetFloor(venueId),
    enabled: Boolean(venueId),
  });
  const items = tables.data?.items ?? [];
  const floorItems = floor.data?.items ?? [];
  // Switching to "At a table" picks the first table, so the choice is never half set.
  const where: Where = tableCode === null ? 'takeaway' : 'table';
  const pick = (next: Where) => onTable(next === 'takeaway' ? null : (items[0]?.code ?? null));
  const labelOf = (code: string) =>
    items.find((table) => table.code === code)?.label ?? t('ownerOrders.table', { code });
  const openTab = openTabPesewasFor(floorItems, tableCode);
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
          style={[styles.select, { borderColor: theme.line, backgroundColor: theme.wash }]}
        >
          <Text variant="body-strong">{labelOf(tableCode)}</Text>
          <View style={styles.selectRight}>
            {openTab ? (
              <View style={styles.tabBadge}>
                <View style={[styles.tabDot, { backgroundColor: theme.fill }]} />
                <Text variant="caption" style={{ color: theme.text }}>
                  {t('ownerPos.openTab', { amount: formatMoney(pesewas(openTab), currency) })}
                </Text>
              </View>
            ) : null}
            <Chevron size={18} color={theme.muted} />
          </View>
        </PressableScale>
      ) : null}
      {tableCode !== null && open ? (
        <ScrollView style={styles.list} nestedScrollEnabled>
          <Chips<string>
            label={t('ownerPos.whichTable')}
            single
            options={items.map((table) => {
              const tab = openTabPesewasFor(floorItems, table.code);
              const base = table.label ?? t('ownerOrders.table', { code: table.code });
              return {
                id: table.code,
                label: tab ? `${base} · ${formatMoney(pesewas(tab), currency)}` : base,
              };
            })}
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
    gap: tokens.space[2],
  },
  selectRight: { flexDirection: 'row', alignItems: 'center', gap: tokens.space[2] },
  tabBadge: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  tabDot: { width: 7, height: 7, borderRadius: 4 },
  // About four rows of tables; more scroll inside.
  list: { maxHeight: 200 },
});
