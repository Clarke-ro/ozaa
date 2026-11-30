import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { tokens } from '@/theme/tokens';
import { Text } from '@/ui/Text';
import { fontFamily, useTheme } from '@/ui/theme';

export type TableColumn<T> = {
  id: string;
  label: string;
  /** Share of the spare width. Columns with a fixed `width` don't grow. */
  flex?: number;
  width?: number;
  /** Numbers and switches line up on the right. */
  align?: 'left' | 'right';
  cell: (row: T) => ReactNode;
};

/**
 * A plain table for wide owner screens: bold column names over one thin line, then a row per item
 * split by fainter lines. No card or shading, so the page reads like a list (Clarke's Chowdeck
 * screens, 30 Nov 2026). Phones use cards instead: six columns don't fit.
 */
export function PlainTable<T>({
  columns,
  rows,
  rowKey,
}: {
  columns: TableColumn<T>[];
  rows: T[];
  rowKey: (row: T) => string;
}) {
  const theme = useTheme();
  const box = (column: TableColumn<T>) => [
    styles.cell,
    column.width ? { width: column.width } : { flex: column.flex ?? 1 },
    column.align === 'right' && styles.right,
  ];
  return (
    <View>
      <View style={[styles.row, styles.head, { borderBottomColor: theme.line }]}>
        {columns.map((column) => (
          <View key={column.id} style={box(column)}>
            <Text style={[styles.label, column.align === 'right' && styles.textRight]}>
              {column.label}
            </Text>
          </View>
        ))}
      </View>
      {rows.map((row) => (
        <View
          key={rowKey(row)}
          style={[styles.row, styles.body, { borderBottomColor: theme.wash }]}
        >
          {columns.map((column) => (
            <View key={column.id} style={box(column)}>
              {column.cell(row)}
            </View>
          ))}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', borderBottomWidth: 1 },
  head: { minHeight: 40 },
  body: { minHeight: 64 },
  cell: { minWidth: 0, paddingHorizontal: tokens.space[2], justifyContent: 'center' },
  right: { alignItems: 'flex-end' },
  label: { fontSize: 14, lineHeight: 20, fontFamily: fontFamily.strong },
  textRight: { textAlign: 'right' },
});
