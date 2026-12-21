import type { TFunction } from 'i18next';
import type { MenuItem } from '@/lib/api/types';

/**
 * The one short note a dish can carry: "Back at 17:00" or "Sold out" when it can't be ordered,
 * else "Popular". Shared by the Editorial, Showcase and Quick order dish looks.
 */
export function dishNote(
  item: MenuItem,
  back: string | null,
  t: TFunction,
): { label: string; off: boolean } | null {
  if (!item.available) {
    return { label: back ? t('menu.backAt', { time: back }) : t('menu.soldOut'), off: true };
  }
  return item.badges.includes('popular') ? { label: t('menu.popular'), off: false } : null;
}
