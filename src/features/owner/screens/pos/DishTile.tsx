import { StyleSheet, Text as Span } from 'react-native';
import { useTranslation } from 'react-i18next';
import type { MenuItem } from '@/lib/api/types';
import { pesewas } from '@/lib/brand';
import { onSale, unitPrice } from '@/lib/dishRules';
import { formatMoney } from '@/lib/money';
import { AddPill } from '@/ui/AddPill';
import { FoodCard, type FoodCardTag } from '@/ui/FoodCard';
import { Text } from '@/ui/Text';
import { useTheme } from '@/ui/theme';
import { CountPill } from './CountPill';

// Same line as the Menu page: 5 or fewer left shows "3 left".
const LOW_STOCK = 5;

/**
 * One dish on the register as a white card (Clarke's inspiration, 12 Dec 2026). Tapping the card
 * or "+ Add" adds one; once the dish is in the order, the button becomes − 2 + and tapping the
 * card still adds one more.
 */
export function DishTile({
  item,
  currency,
  count,
  soldOut,
  onAdd,
  onCount,
}: {
  item: MenuItem;
  currency: string;
  count: number;
  soldOut: boolean;
  onAdd: () => void;
  /** − and + on the card; 0 takes the dish off the order. */
  onCount: (next: number) => void;
}) {
  const theme = useTheme();
  const { t } = useTranslation();
  const money = (amount: number) => formatMoney(pesewas(amount), currency);
  const price = money(unitPrice(item));
  const name = item.name.en;
  const label = soldOut ? t('ownerPos.soldOutLabel', { name }) : t('ownerPos.add', { name, price });
  const tag: FoodCardTag | null = soldOut
    ? { label: t('ownerPos.soldOut'), tone: 'error' }
    : item.stockCount != null && item.stockCount <= LOW_STOCK
      ? { label: t('ownerMenu.left', { count: item.stockCount }), tone: 'warning' }
      : item.badges.includes('popular')
        ? { label: t('ownerMenu.filter.popular'), tone: 'star' }
        : null;

  return (
    <FoodCard
      photo={item.photo}
      name={name}
      description={item.description?.en}
      tag={tag}
      dim={soldOut}
      onOpen={onAdd}
      // The card adds one too, but screen readers hear one Add button per dish: the one below.
      openLabel={soldOut ? label : name}
      disabled={soldOut}
      price={
        <Text
          numberOfLines={1}
          style={[styles.price, { color: theme.text, fontFamily: theme.fonts.strong }]}
        >
          {price}
          {onSale(item) ? (
            // Plain React Native text, so it keeps this line's font but takes its own size.
            <Span
              style={[styles.was, { color: theme.meta }]}
            >{`  ${money(item.pricePesewas)}`}</Span>
          ) : null}
        </Text>
      }
      action={
        soldOut ? null : count > 0 ? (
          <CountPill name={name} count={count} onCount={onCount} />
        ) : (
          <AddPill label={t('ownerPos.addShort')} accessibilityLabel={label} onPress={onAdd} />
        )
      }
    />
  );
}

const styles = StyleSheet.create({
  price: { fontSize: 16, lineHeight: 20, fontVariant: ['tabular-nums'] },
  was: { fontSize: 12, textDecorationLine: 'line-through' },
});
