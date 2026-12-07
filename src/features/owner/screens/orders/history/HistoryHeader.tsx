import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { tokens } from '@/theme/tokens';
import { Text } from '@/ui/Text';
import { fontFamily, useTheme } from '@/ui/theme';
import { COLUMN } from './historyColumns';

/** The History table's column names, wide screens only. */
export function HistoryHeader() {
  const theme = useTheme();
  const { t } = useTranslation();
  const name = (key: string) => t(`ownerOrders.history.columns.${key}`).toUpperCase();
  const cell = [styles.cell, { color: theme.meta }];
  return (
    <View
      style={styles.row}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      <Text style={[cell, { width: COLUMN.order }]}>{name('order')}</Text>
      <Text style={[cell, { width: COLUMN.time }]}>{name('time')}</Text>
      <Text style={[cell, styles.flex]}>{name('items')}</Text>
      <Text style={[cell, { width: COLUMN.channel }]}>{name('channel')}</Text>
      <Text style={[cell, { width: COLUMN.payment }]}>{name('payment')}</Text>
      <Text style={[cell, styles.end, { width: COLUMN.total }]}>{name('total')}</Text>
      <Text style={[cell, styles.end, { width: COLUMN.status }]}>{name('status')}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    gap: tokens.space[3],
    paddingHorizontal: tokens.space[5],
    paddingVertical: tokens.space[3],
  },
  cell: { fontSize: 12, lineHeight: 16, fontFamily: fontFamily.strong, letterSpacing: 0.4 },
  flex: { flex: 1, minWidth: 0 },
  end: { textAlign: 'right' },
});
