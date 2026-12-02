import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Plus } from 'lucide-react-native';
import type { MenuItem } from '@/lib/api/types';
import { pesewas } from '@/lib/brand';
import { unitPrice } from '@/lib/dishRules';
import { formatMoney } from '@/lib/money';
import { tokens } from '@/theme/tokens';
import { PressableScale } from '@/ui/PressableScale';
import { Text } from '@/ui/Text';
import { useTheme } from '@/ui/theme';

/**
 * One dish on the register (canvas POS 1). Wide screens: a tile in the grid, outlined in black
 * with its count once it is in the order. Phones (`row`): a list row with a + button. A sold-out
 * dish is greyed and can't be added. The outline and count are black, not orange: orange is
 * kept for the one Charge button (brand.md).
 */
export function DishTile({
  item,
  currency,
  count,
  soldOut,
  row,
  first,
  onAdd,
}: {
  item: MenuItem;
  currency: string;
  count: number;
  soldOut: boolean;
  row?: boolean;
  first?: boolean;
  onAdd: () => void;
}) {
  const theme = useTheme();
  const { t } = useTranslation();
  const price = formatMoney(pesewas(unitPrice(item)), currency);
  const name = item.name.en;
  const label = soldOut ? t('ownerPos.soldOutLabel', { name }) : t('ownerPos.add', { name, price });
  const ink = soldOut ? theme.meta : theme.text;
  const badge =
    count > 0 ? (
      <View
        style={[styles.badge, { backgroundColor: theme.text }]}
        accessibilityLabel={t('ownerPos.inOrder', { count })}
      >
        <Text style={[styles.badgeText, { color: theme.surface }]}>{count}</Text>
      </View>
    ) : null;

  if (row) {
    return (
      <View style={[styles.row, !first && { borderTopColor: theme.line, borderTopWidth: 1 }]}>
        <View style={styles.flex}>
          <Text variant="body-strong" style={{ color: ink }} numberOfLines={2}>
            {name}
          </Text>
          <Text variant="caption" style={{ color: theme.muted }}>
            {soldOut ? `${price} · ${t('ownerPos.soldOut')}` : price}
          </Text>
        </View>
        {badge}
        <PressableScale
          accessibilityRole="button"
          accessibilityLabel={label}
          disabled={soldOut}
          onPress={onAdd}
          style={[styles.plus, { borderColor: theme.line, backgroundColor: theme.surface }]}
        >
          <Plus size={20} color={ink} />
        </PressableScale>
      </View>
    );
  }
  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityLabel={label}
      disabled={soldOut}
      onPress={onAdd}
      style={({ pressed }) => [
        styles.tile,
        {
          backgroundColor: pressed ? theme.wash : theme.surface,
          borderColor: count > 0 ? theme.text : theme.line,
          borderWidth: count > 0 ? 2 : 1,
        },
      ]}
    >
      <Text variant="body-strong" style={{ color: ink }} numberOfLines={2}>
        {name}
      </Text>
      <View style={styles.foot}>
        <Text variant="caption" style={{ color: soldOut ? theme.meta : theme.muted }}>
          {soldOut ? t('ownerPos.soldOut') : price}
        </Text>
        {badge}
      </View>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  // CardGrid gives each cell an equal share only when the card itself flexes.
  tile: {
    flex: 1,
    minWidth: 0,
    minHeight: 104,
    padding: tokens.space[4],
    borderRadius: 14,
    borderCurve: 'continuous',
    justifyContent: 'space-between',
    gap: tokens.space[2],
  },
  foot: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  badge: {
    minWidth: 26,
    height: 26,
    borderRadius: 13,
    paddingHorizontal: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeText: { fontSize: 13, lineHeight: 16, fontWeight: '700' },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: tokens.space[3],
    paddingVertical: tokens.space[3],
    paddingHorizontal: tokens.space[4],
  },
  flex: { flex: 1, minWidth: 0 },
  plus: {
    width: tokens.touchTarget,
    height: tokens.touchTarget,
    borderRadius: tokens.touchTarget / 2,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
