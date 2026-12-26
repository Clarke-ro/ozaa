import { StyleSheet, Text as Span, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Plus } from 'lucide-react-native';
import type { MenuItem } from '@/lib/api/types';
import { pesewas } from '@/lib/brand';
import { onSale, unitPrice } from '@/lib/dishRules';
import { formatMoney } from '@/lib/money';
import { tokens } from '@/theme/tokens';
import { FoodCard, type FoodCardTag } from '@/ui/FoodCard';
import { PressableScale } from '@/ui/PressableScale';
import { Text } from '@/ui/Text';
import { useTheme } from '@/ui/theme';
import { lineCap } from '../../pos/register';

// Same threshold as Owner Menu: 5 or fewer portions left shows "3 left".
const LOW_STOCK = 5;

/**
 * One dish on the Register, rendered through the shared FoodCard so Register, Owner Menu, and
 * Guest Menu always stay visually consistent.
 */
export function DishTile({
  item,
  currency,
  count,
  soldOut,
  disabled = false,
  onAdd,
}: {
  item: MenuItem;
  currency: string;
  count: number;
  soldOut: boolean;
  /** True once a counter order has already been created and is waiting on payment. */
  disabled?: boolean;
  onAdd: () => void;
}) {
  const theme = useTheme();
  const { t } = useTranslation();
  const money = (amount: number) => formatMoney(pesewas(amount), currency);
  const price = money(unitPrice(item));
  const name = item.name.en;
  const atCap = count >= lineCap(item);
  const addDisabled = soldOut || atCap || disabled;
  const addLabel = soldOut
    ? t('ownerPos.soldOutLabel', { name })
    : t('ownerPos.add', { name, price });

  const tag: FoodCardTag | null = soldOut
    ? { label: t('ownerPos.soldOut'), tone: 'error' }
    : item.stockCount != null && item.stockCount <= LOW_STOCK
      ? { label: t('ownerMenu.left', { count: item.stockCount }), tone: 'warning' }
      : null;

  return (
    <FoodCard
      cardTestID={`pos-dish-card-${item.id}`}
      imageTestID={`pos-dish-image-${item.id}`}
      photo={item.photo}
      name={name}
      tag={tag}
      dim={soldOut}
      disabled={addDisabled}
      onOpen={onAdd}
      openLabel={soldOut ? addLabel : name}
      badge={
        count > 0 && !soldOut ? (
          <View
            accessibilityLabel={t('ownerPos.inOrderOf', { name, count })}
            style={[styles.countBadge, { backgroundColor: theme.fill }]}
          >
            <Text
              style={[styles.countText, { color: theme.onFill, fontFamily: theme.fonts.strong }]}
            >
              {count}
            </Text>
          </View>
        ) : null
      }
      price={
        <Text
          numberOfLines={1}
          style={[styles.price, { color: theme.text, fontFamily: theme.fonts.strong }]}
        >
          {price}
          {onSale(item) ? (
            <Span
              style={[styles.was, { color: theme.meta }]}
            >{` ${money(item.pricePesewas)}`}</Span>
          ) : null}
        </Text>
      }
      action={
        soldOut ? null : (
          <PressableScale
            accessibilityRole="button"
            accessibilityLabel={addLabel}
            disabled={addDisabled}
            hitSlop={6}
            onPress={onAdd}
            style={({ pressed }) => [
              styles.addBtn,
              {
                backgroundColor: addDisabled ? theme.wash : pressed ? theme.pressed : theme.fill,
              },
            ]}
          >
            <Plus size={16} color={addDisabled ? theme.meta : theme.onFill} strokeWidth={2.5} />
          </PressableScale>
        )
      }
    />
  );
}

const styles = StyleSheet.create({
  countBadge: {
    minWidth: 22,
    height: 22,
    paddingHorizontal: 6,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
  },
  countText: { fontSize: 11.5, lineHeight: 15, fontVariant: ['tabular-nums'] },
  price: {
    fontSize: 13.5,
    lineHeight: 18,
    fontVariant: ['tabular-nums'],
  },
  was: { fontSize: 11.5, textDecorationLine: 'line-through' },
  addBtn: {
    width: 30,
    height: 30,
    borderRadius: tokens.owner.controls.radius,
    borderCurve: 'continuous',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
});
