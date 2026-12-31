import { useTranslation } from 'react-i18next';
import type { MenuItem } from '@/lib/api/types';
import { AddPill } from '@/ui/AddPill';
import { FoodCard, type FoodCardTag } from '@/ui/FoodCard';
import { useTheme } from '@/ui/theme';
import { DishPrice } from './DishPrice';
import { priceFrom } from './guestMenu';

/**
 * One dish on the guest menu and online ordering as a white card (Clarke's inspiration,
 * 12 Dec 2026): a note in the top corner, the photo as a round plate, the name, two lines of
 * description, the price and "+ Add" in the venue's own colour. Add puts the dish straight in the
 * order when nothing has to be chosen; otherwise it opens the dish, like tapping the card.
 */
export function DishCard({
  item,
  currency,
  onOpen,
  onAdd,
  back = null,
  label = null,
  width,
  compact = false,
}: {
  item: MenuItem;
  currency?: string;
  onOpen: () => void;
  /** Null when the dish needs a choice first or is sold out. */
  onAdd: (() => void) | null;
  /** "17:00" when a sold-out dish comes back by itself (snoozed), shown instead of Sold out. */
  back?: string | null;
  /** An offer's name, e.g. "Jollof Tuesday", in the card's top corner. */
  label?: string | null;
  /** A fixed width in a sideways row; missing shares the row's width. */
  width?: number;
  /** Tighter card proportions inside 2-column phone previews. */
  compact?: boolean;
}) {
  const theme = useTheme();
  const { t } = useTranslation();
  const off = !item.available;
  const name = item.name.en;
  const tag: FoodCardTag | null = off
    ? { label: back ? t('menu.backAt', { time: back }) : t('menu.soldOut'), tone: 'error' }
    : label
      ? { label, tone: 'accent' }
      : item.badges.includes('popular')
        ? { label: t('menu.popular'), tone: 'star' }
        : null;

  return (
    <FoodCard
      compact={compact}
      photo={item.photo}
      name={name}
      description={item.description?.en}
      tag={tag}
      dim={off}
      onOpen={onOpen}
      openLabel={off ? `${name}, ${t('menu.soldOut')}` : name}
      width={width}
      price={
        <DishPrice
          item={item}
          currency={currency}
          size={compact ? 'compact' : 'body'}
          from={priceFrom(item)}
          color={theme.ink}
        />
      }
      action={
        off ? null : (
          <AddPill
            compact={compact}
            label={t('menu.addShort')}
            accessibilityLabel={
              onAdd ? t('menu.addA11y', { name }) : t('menu.chooseA11y', { name })
            }
            onPress={onAdd ?? onOpen}
            color={{ fill: theme.fill, ink: theme.onFill }}
          />
        )
      }
    />
  );
}
