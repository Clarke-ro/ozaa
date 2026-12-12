import { useTranslation } from 'react-i18next';
import type { MenuItem } from '@/lib/api/types';
import { MenuStrip } from './MenuStrip';
import { DishCard } from './DishCard';
import { useStoreLayout } from './storeLayout';

/**
 * "Most ordered" (BUILD.md 5b.6b): what guests here actually order most, from real sales, not
 * the owner's Popular badge. The caller passes nothing under three dishes, and the row hides.
 */
export function MostOrdered({
  dishes,
  currency,
  onOpen,
  onAdd,
  store = false,
}: {
  dishes: MenuItem[];
  currency: string;
  onOpen: (menuItemId: string) => void;
  /** Null for a dish that needs choices first; it opens instead. */
  onAdd: (item: MenuItem) => (() => void) | null;
  /** The online page's bigger row title. */
  store?: boolean;
}) {
  const { t } = useTranslation();
  const { cardWidth } = useStoreLayout();
  if (dishes.length === 0) return null;
  return (
    <MenuStrip title={t('menu.mostOrdered')} big={store}>
      {dishes.map((item) => (
        <DishCard
          key={item.id}
          item={item}
          currency={currency}
          width={cardWidth}
          onOpen={() => onOpen(item.id)}
          onAdd={onAdd(item)}
        />
      ))}
    </MenuStrip>
  );
}
