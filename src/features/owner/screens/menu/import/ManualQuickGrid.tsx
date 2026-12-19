import { Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Plus, X } from 'lucide-react-native';
import { tokens } from '@/theme/tokens';
import { Text } from '@/ui/Text';
import { TextField } from '@/ui/TextField';
import { fontFamily, useTheme } from '@/ui/theme';
import type { ManualMenuRow } from './importDraftState';

/** Compact multi-row manual entry grid inside "Manual or paste text". */
export function ManualQuickGrid({
  rows,
  currencySymbol,
  onChange,
}: {
  rows: ManualMenuRow[];
  currencySymbol: string;
  onChange: (next: ManualMenuRow[]) => void;
}) {
  const { t } = useTranslation();
  const theme = useTheme();

  const update = (id: string, patch: Partial<ManualMenuRow>) =>
    onChange(rows.map((row) => (row.id === id ? { ...row, ...patch } : row)));

  const remove = (id: string) => {
    const next = rows.filter((row) => row.id !== id);
    onChange(
      next.length ? next : [{ id: `row_${Date.now()}`, category: 'Mains', name: '', price: '' }],
    );
  };

  const addRow = () => {
    const lastCategory = rows[rows.length - 1]?.category || 'Mains';
    onChange([
      ...rows,
      { id: `row_${Date.now()}_${rows.length}`, category: lastCategory, name: '', price: '' },
    ]);
  };

  return (
    <View style={styles.stack}>
      <View style={styles.headRow}>
        <Text variant="caption" style={[styles.colCat, { color: theme.muted }]}>
          {t('ownerMenu.import.gridSection')}
        </Text>
        <Text variant="caption" style={[styles.colName, { color: theme.muted }]}>
          {t('ownerMenu.import.gridDish')}
        </Text>
        <Text variant="caption" style={[styles.colPrice, { color: theme.muted }]}>
          {currencySymbol}
        </Text>
        <View style={styles.colAct} />
      </View>

      {rows.map((row) => (
        <View key={row.id} style={styles.row}>
          <TextField
            value={row.category}
            onChangeText={(category) => update(row.id, { category })}
            placeholder={t('ownerMenu.import.gridSectionHint')}
            placeholderTextColor={theme.meta}
            accessibilityLabel={t('ownerMenu.import.gridSection')}
            style={[
              styles.input,
              styles.colCat,
              {
                color: theme.text,
                borderColor: theme.line,
                backgroundColor: theme.white,
              },
            ]}
          />
          <TextField
            value={row.name}
            onChangeText={(name) => update(row.id, { name })}
            placeholder={t('ownerMenu.import.gridDishHint')}
            placeholderTextColor={theme.meta}
            accessibilityLabel={t('ownerMenu.import.gridDish')}
            style={[
              styles.input,
              styles.colName,
              {
                color: theme.text,
                borderColor: theme.line,
                backgroundColor: theme.white,
              },
            ]}
          />
          <TextField
            value={row.price}
            onChangeText={(price) => update(row.id, { price })}
            placeholder="0"
            placeholderTextColor={theme.meta}
            keyboardType="decimal-pad"
            accessibilityLabel={t('ownerMenu.import.gridPrice')}
            style={[
              styles.input,
              styles.colPrice,
              styles.numInput,
              {
                color: theme.text,
                borderColor: theme.line,
                backgroundColor: theme.white,
              },
            ]}
          />
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('ownerMenu.import.removeRow')}
            onPress={() => remove(row.id)}
            style={styles.removeBtn}
          >
            <X size={16} color={theme.muted} />
          </Pressable>
        </View>
      ))}

      <Pressable
        accessibilityRole="button"
        onPress={addRow}
        style={[styles.addBtn, { borderColor: theme.line }]}
      >
        <Plus size={15} color={theme.text} strokeWidth={2.2} />
        <Text variant="caption" style={[styles.strong, { color: theme.text }]}>
          {t('ownerMenu.import.addRow')}
        </Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  stack: { gap: tokens.space[2] },
  headRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: tokens.space[2],
    paddingHorizontal: 2,
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: tokens.space[2] },
  colCat: { width: 96 },
  colName: { flex: 1 },
  colPrice: { width: 76 },
  colAct: { width: 32 },
  input: {
    height: 40,
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 10,
    fontSize: 14,
    fontFamily: fontFamily.regular,
  },
  numInput: { textAlign: 'right' },
  removeBtn: { width: 32, height: 40, alignItems: 'center', justifyContent: 'center' },
  addBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    height: 38,
    borderRadius: 8,
    borderWidth: 1,
    borderStyle: 'dashed',
    marginTop: 2,
  },
  strong: { fontFamily: fontFamily.strong },
});
