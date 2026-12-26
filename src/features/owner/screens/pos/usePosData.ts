import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { DEFAULT_CURRENCY } from '@/lib/money';
import { ownerKeys } from '../../data/keys';
import { useVenuePay } from '../orders/useVenuePay';

/**
 * What the register needs: the venue (currency, time zone, name), its menu, the in-person ways it
 * takes money, and the business TIN for the receipt. Waiters can't read the business, so a
 * missing TIN just leaves that line off the receipt.
 */
export function usePosData(venueId: string) {
  const { venue, methods, onlineMomo } = useVenuePay(venueId);
  const slug = venue.data?.slug ?? '';
  const menu = useQuery({
    queryKey: ownerKeys.menu(slug),
    queryFn: () => api.getMenu(slug),
    enabled: Boolean(slug),
  });
  const business = useQuery({
    queryKey: ownerKeys.business(),
    queryFn: () => api.ownerGetBusiness(),
    retry: false,
  });
  const promos = useQuery({
    queryKey: ownerKeys.promos(venueId),
    queryFn: () => api.ownerListPromos(venueId),
    enabled: Boolean(venueId),
  });
  useQuery({
    queryKey: ownerKeys.tables(venueId),
    queryFn: () => api.ownerListTables(venueId),
    enabled: Boolean(venueId),
  });
  return {
    venue,
    menu,
    methods,
    onlineMomo,
    promos: promos.data?.items ?? [],
    currency: venue.data?.currency ?? DEFAULT_CURRENCY,
    timeZone: venue.data?.hours.timezone ?? 'Africa/Accra',
    tin: business.data?.business.tin ?? null,
  };
}
