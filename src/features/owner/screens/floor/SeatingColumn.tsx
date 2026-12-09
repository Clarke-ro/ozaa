import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import type { FloorTable } from '@/lib/api/types';
import { tokens } from '@/theme/tokens';
import { FilterChips } from '@/ui/FilterChips';
import { partyOf } from './plan/chairLayout';
import { needsYou, roomLook } from './plan/roomLook';
import { SEATING_TABS, seatingCounts, seatingList, type SeatingTab } from './plan/seatingList';
import { SeatingCard, type QuickAction } from './SeatingCard';

/**
 * The list beside the plan (Clarke's picture): tabs with counts, then a card per table, the ones
 * that need someone first. Bookings, the date bar and "Add reservation" join it in BUILD.md 9b.4.
 */
export function SeatingColumn({
  tables,
  name,
  holdMinutes,
  now,
  picked,
  onPick,
  detailOf,
  quickFor,
}: {
  tables: readonly FloorTable[];
  name: (table: FloorTable) => string;
  holdMinutes: number;
  now: Date;
  picked: string | null;
  onPick: (id: string) => void;
  detailOf: (table: FloorTable) => string | null;
  quickFor: (table: FloorTable) => QuickAction | undefined;
}) {
  const { t } = useTranslation();
  const [tab, setTab] = useState<SeatingTab>('all');
  const counts = seatingCounts(tables, holdMinutes, now);
  return (
    <View style={styles.stack}>
      <FilterChips
        label={t('ownerFloor.filter.label')}
        value={tab}
        onChange={setTab}
        items={SEATING_TABS.map((id) => ({
          id,
          label: t(`ownerFloor.plan.tab.${id}`),
          count: counts[id],
        }))}
      />
      <View style={styles.list}>
        {seatingList(tables, tab, holdMinutes, now).map((table) => {
          const look = roomLook(table, holdMinutes, now);
          return (
            <SeatingCard
              key={table.id}
              table={table}
              name={name(table)}
              look={look}
              need={needsYou(table.status)}
              people={partyOf(table, look)}
              detail={detailOf(table)}
              selected={picked === table.id}
              onPress={() => onPick(table.id)}
              quick={quickFor(table)}
            />
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  stack: { gap: tokens.space[4] },
  list: { gap: tokens.space[3] },
});
