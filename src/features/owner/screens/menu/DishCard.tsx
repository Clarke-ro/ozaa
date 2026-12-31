import { StyleSheet, Text as Span } from 'react-native';
import { useTranslation } from 'react-i18next';
import type { MenuItem } from '@/lib/api/types';
import { pesewas } from '@/lib/brand';
import { onSale, unitPrice } from '@/lib/dishRules';
import { formatMoney } from '@/lib/money';
import { backAt } from '@/lib/snooze';
import { useNow } from '@/lib/useNow';
import { FoodCard, type FoodCardTag } from '@/ui/FoodCard';
import { Text } from '@/ui/Text';
import { useTheme } from '@/ui/theme';

const LOW_STOCK = 5;

/**
 * One dish on the Menu page: a dominant top food photo and a single narrow bottom line with the
 * dish name on the left and its price right-aligned. Tapping the card opens DishDrawer where the
 * owner edits details and sold-out / hidden status.
 */
export function DishCard({
  item,
  currency,
  timeZone,
  compact = false,
  onEdit,
}: {
  item: MenuItem;
  currency: string;
  timeZone: string;
  compact?: boolean;
  onEdit: () => void;
}) {
  const theme = useTheme();
  const { t } = useTranslation();
  const now = useNow(60_000);
  // Snoozed: sold out until a time, shown as "Back 17:00" on the photo pill.
  const back = backAt(item, now, timeZone);
  const on = item.available && back === null;
  const off = !on || item.hidden === true;
  const money = (amount: number) => formatMoney(pesewas(amount), currency);
  const sale = onSale(item);

  const tag: FoodCardTag | null = back
    ? { label: t('ownerMenu.backAt', { time: back }), tone: 'error' }
    : !item.available
      ? { label: t('owner.soldOut'), tone: 'error' }
      : item.hidden
        ? { label: t('ownerMenu.statusHidden'), tone: 'quiet' }
        : item.stockCount != null && item.stockCount <= LOW_STOCK
          ? { label: t('ownerMenu.left', { count: item.stockCount }), tone: 'warning' }
          : item.photo?.sample
            ? { label: t('ownerMenu.studio.badge.sample'), tone: 'quiet' }
            : item.badges.includes('popular')
              ? { label: t('ownerMenu.filter.popular'), tone: 'star' }
              : null;

  return (
    <FoodCard
      compact={compact}
      inlineFooter
      cardTestID={`menu-dish-card-${item.id}`}
      imageTestID={`menu-dish-image-${item.id}`}
      photo={item.photo}
      name={item.name.en}
      tag={tag}
      dim={off}
      onOpen={onEdit}
      openLabel={t('ownerMenu.editA11y', { name: item.name.en })}
      price={
        <Text
          numberOfLines={1}
          style={[styles.price, { color: theme.muted, fontFamily: theme.fonts.strong }]}
        >
          {money(sale ? unitPrice(item) : item.pricePesewas)}
          {sale ? (
            // Plain React Native text, so it keeps this line's font but takes its own size.
            <Span
              style={[styles.was, { color: theme.meta }]}
            >{` ${money(item.pricePesewas)}`}</Span>
          ) : null}
        </Text>
      }
      action={null}
    />
  );
}

const styles = StyleSheet.create({
  price: { fontSize: 11.5, lineHeight: 16, fontVariant: ['tabular-nums'] },
  was: { fontSize: 10, textDecorationLine: 'line-through' },
});
