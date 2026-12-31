import { StyleSheet, Text as Span, View } from 'react-native';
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
import { Toggle } from '../../kit';

const LOW_STOCK = 5;

/**
 * One dish on the Menu page as the same white card as the register (Clarke's inspiration,
 * 12 Dec 2026). Tapping the card opens the dish to edit; the on-the-menu switch sits where the
 * register has "+ Add". At most one note shows in the top corner.
 */
export function DishCard({
  item,
  currency,
  timeZone,
  compact = false,
  onToggle,
  onEdit,
}: {
  item: MenuItem;
  currency: string;
  timeZone: string;
  compact?: boolean;
  onToggle: () => void;
  onEdit: () => void;
}) {
  const theme = useTheme();
  const { t } = useTranslation();
  const now = useNow(60_000);
  // Snoozed: sold out until a time, shown as "Back 17:00" with the switch off.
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
          style={[
            styles.price,
            compact && styles.priceCompact,
            { color: theme.text, fontFamily: theme.fonts.strong },
          ]}
        >
          {money(sale ? unitPrice(item) : item.pricePesewas)}
          {sale ? (
            // Plain React Native text, so it keeps this line's font but takes its own size.
            <Span
              style={[styles.was, compact && styles.wasCompact, { color: theme.meta }]}
            >{` ${money(item.pricePesewas)}`}</Span>
          ) : null}
        </Text>
      }
      action={
        <View style={compact ? styles.compactToggle : undefined}>
          <Toggle
            value={on}
            onChange={onToggle}
            label={t('ownerMenu.availableA11y', { name: item.name.en })}
          />
        </View>
      }
    />
  );
}

const styles = StyleSheet.create({
  price: { fontSize: 13.5, lineHeight: 18, fontVariant: ['tabular-nums'] },
  priceCompact: { fontSize: 11.5, lineHeight: 15 },
  was: { fontSize: 11.5, textDecorationLine: 'line-through' },
  wasCompact: { fontSize: 10 },
  // 0.84 keeps the 30 px Toggle at 25 px tall (above the 24 px WCAG target size minimum).
  compactToggle: { transform: [{ scale: 0.84 }], marginRight: -4 },
});
