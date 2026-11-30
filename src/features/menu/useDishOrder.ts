import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Clock, Flame } from 'lucide-react-native';
import { api } from '@/lib/api';
import { pesewas } from '@/lib/brand';
import { addOnTotal, missingChoice } from '@/lib/dishLogic';
import { asGuestSees, isOnGuestMenu, quantityLimits, unitPrice } from '@/lib/dishRules';
import { hapticImpactLight } from '@/lib/haptics';
import { DEFAULT_CURRENCY, formatMoney } from '@/lib/money';
import { guestKeys } from '@/lib/queryKeys';
import { useNow } from '@/lib/useNow';
import { useCart } from '@/features/cart';
import { canOrderHere, useAtTable } from '@/features/session';
import { useVenue } from '@/features/venue';

/**
 * Everything a dish view needs to order it: the dish, the guest's add-on picks, the count kept
 * inside the owner's limits, the full price and Add. Shared by the dish page and the online
 * page's dish pop-up, so both price a dish the same way. `onAdded` runs after the dish goes in.
 */
export function useDishOrder(slug: string, itemId: string, onAdded: () => void) {
  const { t } = useTranslation();
  const add = useCart((state) => state.add);
  const atTable = useAtTable(slug);
  const menu = useQuery({ queryKey: guestKeys.menu(slug), queryFn: () => api.getMenu(slug) });
  const venue = useVenue(slug);
  const [quantity, setQuantity] = useState(1);
  const [note, setNote] = useState('');
  const [picks, setPicks] = useState<Record<string, string[]>>({});
  const [showMissing, setShowMissing] = useState(false);
  const now = useNow(60_000);
  const dishes = asGuestSees(menu.data?.items ?? [], now);
  const found = dishes.find((candidate) => candidate.id === itemId);
  const item = found && isOnGuestMenu(found) ? found : null;
  const currency = venue.data?.currency ?? DEFAULT_CURRENCY;
  const money = (v: number) => formatMoney(pesewas(v), currency);

  const extra = item ? addOnTotal(item.modifierGroups, picks) : 0;
  const limits = item ? quantityLimits(item) : { min: 1, max: 1 };
  // Keep the count inside the owner's limits, even if stock dropped while the dish was open.
  const count = Math.min(limits.max, Math.max(limits.min, quantity));
  const total = item ? (unitPrice(item) + extra) * count : 0;
  const missing = item ? missingChoice(item.modifierGroups, picks) : null;
  const related = item
    ? dishes
        .filter(
          (i) =>
            i.categoryId === item.categoryId && i.id !== item.id && i.available && isOnGuestMenu(i),
        )
        .slice(0, 6)
    : [];
  const facts = (
    item
      ? [
          item.prepMinutes
            ? { icon: Clock, text: t('menu.prep', { count: item.prepMinutes }) }
            : null,
          item.calories ? { icon: Flame, text: t('menu.kcal', { count: item.calories }) } : null,
        ]
      : []
  ).filter(Boolean) as { icon: typeof Clock; text: string }[];

  const submit = () => {
    if (!item) return;
    if (missing) {
      setShowMissing(true);
      return;
    }
    void hapticImpactLight();
    add(slug, {
      menuItemId: item.id,
      name: item.name.en,
      quantity: count,
      unitPricePesewas: pesewas(unitPrice(item)),
      modifierPesewas: pesewas(extra),
      modifierOptionIds: Object.values(picks).flat(),
      note: note.trim() || undefined,
    });
    onAdded();
  };

  return {
    loading: menu.isLoading,
    item,
    // Browse only from the venue link when the venue takes no online orders.
    canOrder: canOrderHere(atTable, venue.data),
    currency,
    money,
    picks,
    pick: (groupId: string, ids: string[]) => setPicks((p) => ({ ...p, [groupId]: ids })),
    missing,
    showMissing,
    count,
    limits,
    less: () => setQuantity(Math.max(limits.min, count - 1)),
    more: () => setQuantity(Math.min(limits.max, count + 1)),
    note,
    setNote,
    total,
    related,
    facts,
    submit,
  };
}
