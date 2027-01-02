import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import type { FloorTable } from '@/lib/api/types';
import { tokens } from '@/theme/tokens';
import { useTheme } from '@/ui/theme';
import { FilterChipBar } from '../../../kit';
import { NO_AREA, areaTabsOf, inArea } from './areaTabs';
import { partyOf, seatsToDraw, tableShape } from './chairLayout';
import { useOwnerLayout } from '../../../chrome/layout';
import { Legend } from './Legend';
import { PlanTable } from './PlanTable';
import { planRows } from './planRows';
import { needsYou, roomLook } from './roomLook';

// Four spots a row once the plan is wide enough for two big tables side by side, else two.
const FOUR_FROM = 640;
const GAP = 16;

/**
 * The floor plan from Clarke's picture: area tabs, the legend, then every table of that area on
 * a white card, laid out in rows like the picture (a big table takes two spots). Tables are placed
 * in table order; there is no dragging.
 */
export function FloorPlan({
  tables,
  name,
  holdMinutes,
  now,
  picked,
  onPick,
}: {
  tables: readonly FloorTable[];
  name: (table: FloorTable) => string;
  holdMinutes: number;
  now: Date;
  picked: string | null;
  onPick: (id: string) => void;
}) {
  const theme = useTheme();
  const { t } = useTranslation();
  const { wide } = useOwnerLayout();
  const tabs = areaTabsOf(tables);
  const [chosen, setChosen] = useState<string | null>(null);
  // The first area until the owner picks one; none when the venue has no areas.
  const area = chosen && tabs.includes(chosen) ? chosen : (tabs[0] ?? null);
  const [width, setWidth] = useState(0);
  const columns = width >= FOUR_FROM ? 4 : 2;
  const cell = width ? (width - GAP * (columns - 1)) / columns : 0;
  const rows = planRows(
    tables.filter((table) => inArea(table, area)),
    columns,
  );

  return (
    <View style={styles.stack}>
      {/* The area chips lead, with no heading before them (Clarke, 9 Dec 2026): the page title
          already says Floor. */}
      {tabs.length > 1 && area ? (
        <FilterChipBar
          label={t('ownerFloor.plan.areas')}
          value={area}
          onChange={setChosen}
          options={tabs.map((id) => ({
            id,
            label: id === NO_AREA ? t('ownerFloor.plan.noArea') : id,
          }))}
        />
      ) : null}
      <Legend compact={!wide} />
      <View
        style={[styles.canvas, { backgroundColor: theme.surface, borderColor: theme.line }]}
        onLayout={(event) => setWidth(event.nativeEvent.layout.width - PAD * 2)}
      >
        {cell > 0
          ? rows.map((row) => (
              <View key={row.map((table) => table.id).join()} style={styles.row}>
                {row.map((table) => {
                  const seats = seatsToDraw(table.seats);
                  const spots = Math.min(columns, tableShape(seats) === 'wide' ? 2 : 1);
                  const look = roomLook(table, holdMinutes, now);
                  return (
                    <View
                      key={table.id}
                      style={[styles.cell, { width: cell * spots + GAP * (spots - 1) }]}
                    >
                      <PlanTable
                        name={name(table)}
                        seats={seats}
                        people={partyOf(table, look)}
                        look={look}
                        need={needsYou(table.status)}
                        selected={picked === table.id}
                        onPress={() => onPick(table.id)}
                      />
                    </View>
                  );
                })}
              </View>
            ))
          : null}
      </View>
    </View>
  );
}

const PAD = 24;

const styles = StyleSheet.create({
  stack: { gap: tokens.space[4] },
  canvas: {
    borderRadius: tokens.owner.controls.cardRadius,
    borderWidth: 1,
    padding: PAD,
    gap: 28,
    minHeight: 240,
  },
  row: { flexDirection: 'row', gap: GAP },
  cell: { alignItems: 'center', justifyContent: 'center' },
});
