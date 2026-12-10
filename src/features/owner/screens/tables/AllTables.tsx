import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Download, Nfc, Pencil, Printer, Users } from 'lucide-react-native';
import type { Table } from '@/lib/api/types';
import { tokens } from '@/theme/tokens';
import { Text } from '@/ui/Text';
import { fontFamily, useTheme } from '@/ui/theme';
import { useOwnerLayout } from '../../chrome/layout';
import { SectionHead } from '../dashboard/SectionHead';
import { IconAction } from './IconAction';
import { canPrint } from './qrActions';

// Canvas grid: columns at least 176 px wide, 16 px apart.
const MIN = 176;
const GAP = 16;

/** Every table's card in the chosen style, each with its own Print, Download and NFC tag. */
export function AllTables({
  tables,
  styleLabel,
  name,
  renderCard,
  onPrint,
  onDownload,
  onNfc,
  onEdit,
}: {
  tables: Table[];
  styleLabel: string;
  name: (table: Table) => string;
  /** `width` is the column's width, so the card can shrink to fit a narrow phone. */
  renderCard: (table: Table, width: number) => React.ReactNode;
  onPrint: (table: Table) => void;
  onDownload: (table: Table) => void;
  onNfc: (table: Table) => void;
  /** Owners and managers: change the name, area and seats. Missing for other roles. */
  onEdit?: (table: Table) => void;
}) {
  const theme = useTheme();
  const { t } = useTranslation();
  const [width, setWidth] = useState(0);
  const { wide } = useOwnerLayout();
  // Phones always get two cards a row (Clarke, 2026-11-17); wider screens fit as many as they can.
  const fit = Math.max(1, Math.floor((width + GAP) / (MIN + GAP)));
  const columns = wide ? fit : 2;
  const cell = width ? (width - GAP * (columns - 1)) / columns : MIN;
  return (
    <View style={styles.stack}>
      <SectionHead
        title={t('ownerTables.allTables')}
        badge={String(tables.length)}
        badgeTone="neutral"
        meta={styleLabel}
      />
      <View style={styles.grid} onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
        {tables.map((table) => (
          <View
            key={table.id}
            testID={`table-card-${table.code}`}
            style={[styles.item, { width: cell }]}
          >
            <View style={[styles.tile, { backgroundColor: theme.line }]}>
              {renderCard(table, cell)}
            </View>
            <View style={styles.foot}>
              <View style={styles.names}>
                <Text style={styles.name} numberOfLines={1}>
                  {name(table)}
                </Text>
                {table.area || table.seats ? (
                  <View style={styles.metaRow}>
                    {table.area ? (
                      <Text variant="caption" style={{ color: theme.muted }} numberOfLines={1}>
                        {table.area}
                      </Text>
                    ) : null}
                    {table.seats ? (
                      <View style={styles.seats}>
                        <Users size={12} color={theme.meta} strokeWidth={2} />
                        <Text variant="caption" style={[styles.seatCount, { color: theme.meta }]}>
                          {t('ownerTables.seats', { count: table.seats })}
                        </Text>
                      </View>
                    ) : null}
                  </View>
                ) : null}
              </View>
              <View style={styles.actions}>
                {onEdit ? (
                  <IconAction
                    icon={Pencil}
                    label={t('ownerTables.edit.one', { name: name(table) })}
                    onPress={() => onEdit(table)}
                    compact
                  />
                ) : null}
                {canPrint ? (
                  <>
                    <IconAction
                      icon={Printer}
                      label={t('ownerTables.printOne', { name: name(table) })}
                      onPress={() => onPrint(table)}
                      compact
                    />
                    <IconAction
                      icon={Download}
                      label={t('ownerTables.downloadOne', { name: name(table) })}
                      onPress={() => onDownload(table)}
                      compact
                    />
                  </>
                ) : null}
                <IconAction
                  icon={Nfc}
                  label={t('ownerTables.nfcOne', { name: name(table) })}
                  onPress={() => onNfc(table)}
                  compact
                />
              </View>
            </View>
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  stack: { gap: tokens.owner.controls.headGap },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: GAP },
  item: { gap: tokens.space[2] },
  tile: {
    minHeight: 260,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 16,
    paddingHorizontal: 8,
    borderRadius: 16,
    overflow: 'hidden',
  },
  // Four 36 px icon buttons need 162 px on their own; stacking keeps the name, area and seats
  // full-width on 176 px columns instead of squeezing text to zero.
  foot: { gap: tokens.space[2] },
  names: { gap: 2 },
  name: { fontSize: 15, fontFamily: fontFamily.strong },
  metaRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: tokens.space[2] },
  seats: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  seatCount: { fontVariant: ['tabular-nums'] },
  actions: { flexDirection: 'row', alignItems: 'center', gap: 6 },
});
