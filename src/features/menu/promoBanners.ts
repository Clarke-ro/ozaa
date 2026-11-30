import type { MenuItem, Offer } from '@/lib/api/types';
import { isOnGuestMenu } from '@/lib/dishRules';

export type PromoBanner = {
  id: string;
  title: string;
  detail: string | null;
  /** The dish the offer is for, shown in the banner; null for a general announcement. */
  item: MenuItem | null;
  endsAt: string | null;
};

/**
 * The sliding banners at the top of the online page (Clarke, 30 Nov 2026): the owner's offers
 * running now, used to advertise or announce something. An offer for a dish shows that dish and
 * can order it; an offer for a dish guests can't order now stays out, so no banner leads nowhere.
 */
export function promoBanners(items: MenuItem[], offers: Offer[], now: number): PromoBanner[] {
  const byId = new Map(items.map((item) => [item.id, item]));
  return offers.flatMap((offer): PromoBanner[] => {
    if (offer.endsAt && Date.parse(offer.endsAt) <= now) return [];
    const item = offer.menuItemId ? byId.get(offer.menuItemId) : undefined;
    if (offer.menuItemId && !(item && isOnGuestMenu(item) && item.available)) return [];
    return [
      {
        id: offer.id,
        title: offer.title.en ?? '',
        detail: offer.detail?.en ?? null,
        item: item ?? null,
        endsAt: offer.endsAt ?? null,
      },
    ];
  });
}
