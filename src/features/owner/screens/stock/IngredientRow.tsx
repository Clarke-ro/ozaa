import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Pencil, Trash2 } from 'lucide-react-native';
import type { Ingredient } from '@/lib/api/types';
import { tokens } from '@/theme/tokens';
import { Button } from '@/ui/Button';
import { PressableScale } from '@/ui/PressableScale';
import { Text } from '@/ui/Text';
import { useTheme } from '@/ui/theme';
import { RowMenu, ToneTag } from '../../kit';
import { LEVEL_TONE, useStockWords } from './useStockWords';

/**
 * One ingredient (canvas Stock 1). Wide: a table row with on hand, low level, the dishes that
 * use it, its status and Change stock. Phones: name, amount and status; tapping changes stock.
 * Owners and managers also get Edit and Delete in the ⋮ menu.
 */
export function IngredientRow({
  item,
  wide,
  first,
  canEdit,
  onChange,
  onEdit,
  onDelete,
}: {
  item: Ingredient;
  wide: boolean;
  first: boolean;
  canEdit: boolean;
  onChange: () => void;
  onEdit: () => void;
  onDelete: () => void;
}) {
  const theme = useTheme();
  const { t } = useTranslation();
  const words = useStockWords();
  const onHand = words.amount(item.onHand, item.unit);
  const lowAt = item.lowAt === null ? t('ownerStock.noLow') : words.amount(item.lowAt, item.unit);
  const used =
    item.usedIn.length === 0
      ? t('ownerStock.nowhere')
      : item.usedIn.length > 2
        ? t('ownerStock.moreDishes', { count: item.usedIn.length })
        : item.usedIn.map((d) => d.name).join(', ');
  const tag = <ToneTag label={t(`ownerStock.level.${item.level}`)} tone={LEVEL_TONE[item.level]} />;
  const line = !first && { borderTopWidth: 1, borderTopColor: theme.line };
  const menu = canEdit ? (
    <RowMenu
      label={t('ownerStock.rowMenu', { name: item.name })}
      actions={[
        { label: t('ownerStock.edit'), icon: Pencil, onPress: onEdit },
        { label: t('ownerStock.delete'), icon: Trash2, onPress: onDelete, destructive: true },
      ]}
    />
  ) : null;

  if (!wide) {
    return (
      <View style={[styles.phone, line]}>
        <PressableScale
          accessibilityRole="button"
          accessibilityLabel={`${item.name}, ${onHand}, ${t(`ownerStock.level.${item.level}`)}`}
          onPress={onChange}
          style={styles.phoneMain}
        >
          <View style={styles.flex}>
            <Text variant="body-strong">{item.name}</Text>
            <Text variant="caption" style={{ color: theme.muted }}>
              {item.lowAt === null
                ? onHand
                : `${onHand} · ${t('ownerStock.lowAtShort', { amount: lowAt })}`}
            </Text>
          </View>
          {tag}
        </PressableScale>
        {menu}
      </View>
    );
  }
  return (
    <View style={[styles.row, line]}>
      <Text variant="body-strong" style={styles.name} numberOfLines={1}>
        {item.name}
      </Text>
      <Text variant="body" style={styles.col}>
        {onHand}
      </Text>
      <Text variant="body" style={[styles.col, { color: theme.muted }]}>
        {lowAt}
      </Text>
      <Text variant="caption" style={[styles.used, { color: theme.muted }]} numberOfLines={1}>
        {used}
      </Text>
      <View style={styles.col}>{tag}</View>
      <View style={styles.actions}>
        <Button label={t('ownerStock.change')} tone="secondary" onPress={onChange} />
        {menu}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: tokens.space[4],
    paddingHorizontal: tokens.space[5],
    paddingVertical: tokens.space[3],
  },
  name: { flex: 2, minWidth: 0 },
  col: { flex: 1.1, minWidth: 0 },
  used: { flex: 1.6, minWidth: 0 },
  actions: { flexDirection: 'row', alignItems: 'center', gap: tokens.space[1] },
  phone: { flexDirection: 'row', alignItems: 'center', paddingRight: tokens.space[2] },
  phoneMain: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: tokens.space[3],
    padding: tokens.space[4],
  },
  flex: { flex: 1, minWidth: 0 },
});
