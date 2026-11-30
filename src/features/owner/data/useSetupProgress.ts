import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { checklist } from '../screens/setup/setupFlow';
import { ownerKeys } from './keys';

/**
 * How many of Setup's five steps are done, from the same caches the Setup page reads, so the
 * count here always matches its checklist. Null until everything has loaded, or for staff.
 */
export function useSetupProgress(venueId: string): { done: number; total: number } | null {
  const on = Boolean(venueId);
  const venue = useQuery({
    queryKey: ownerKeys.venue(venueId),
    queryFn: () => api.ownerGetVenue(venueId),
    enabled: on,
  });
  const slug = venue.data?.slug ?? '';
  const menu = useQuery({
    queryKey: ownerKeys.menu(slug),
    queryFn: () => api.getMenu(slug),
    enabled: Boolean(slug),
  });
  const tables = useQuery({
    queryKey: ownerKeys.tables(venueId),
    queryFn: () => api.ownerListTables(venueId),
    enabled: on,
  });
  const payment = useQuery({
    queryKey: ownerKeys.paymentSettings(venueId),
    queryFn: () => api.ownerGetPaymentSettings(venueId),
    enabled: on,
  });
  const v = venue.data;
  if (!v || !menu.data || !tables.data || !payment.data) return null;
  const { items, done } = checklist({
    venueName: v.name,
    tableCount: tables.data.items.length,
    dishCount: menu.data.items.length,
    wifiName: v.wifi?.ssid ?? '',
    paystack: Boolean(payment.data.paystack),
  });
  return { done, total: items.length };
}
