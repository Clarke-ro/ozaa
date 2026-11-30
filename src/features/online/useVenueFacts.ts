import { Linking } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Bike, Clock, Phone, Receipt, ShoppingBag } from 'lucide-react-native';
import type { VenuePublic } from '@/lib/api/types';
import { pesewas } from '@/lib/brand';
import { DEFAULT_CURRENCY, formatMoney } from '@/lib/money';
import { onlineOrderingOf } from '@/lib/onlineOrdering';
import { formatPhone } from '@/lib/phone';
import { todayHours } from '@/lib/time';
import type { SheetRowData } from './SheetRow';

/**
 * The "Order info" rows of the side menu: pickup time, delivery fee, minimum order, today's hours
 * and a Call row that rings the venue. Short values only; the full details are on the About page.
 */
export function useVenueFacts(venue: VenuePublic): SheetRowData[] {
  const { t } = useTranslation();
  const ordering = onlineOrderingOf(venue.onlineOrdering);
  const delivery = ordering.delivery;
  return [
    ...(ordering.enabled && ordering.pickup.enabled
      ? [
          {
            key: 'pickup',
            icon: ShoppingBag,
            label: t('linkOrder.pickup'),
            value: t('online.minutes', { minutes: ordering.pickup.prepMinutes }),
          },
        ]
      : []),
    ...(ordering.enabled && delivery.enabled
      ? [
          {
            key: 'delivery',
            icon: Bike,
            label: t('linkOrder.delivery'),
            value:
              delivery.minimumFeePesewas > 0
                ? t('online.feeFrom', {
                    amount: formatMoney(
                      pesewas(delivery.minimumFeePesewas),
                      venue.currency ?? DEFAULT_CURRENCY,
                    ),
                  })
                : t('online.free'),
          },
        ]
      : []),
    ...(ordering.enabled && (ordering.minimumOrderPesewas ?? 0) > 0
      ? [
          {
            key: 'minimum',
            icon: Receipt,
            label: t('online.minimumOrder'),
            value: formatMoney(
              pesewas(ordering.minimumOrderPesewas ?? 0),
              venue.currency ?? DEFAULT_CURRENCY,
            ),
          },
        ]
      : []),
    {
      key: 'hours',
      icon: Clock,
      label: t('online.hoursToday'),
      value: todayHours(venue.hours, new Date()),
    },
    ...(venue.phone
      ? [
          {
            key: 'call',
            icon: Phone,
            label: t('online.call'),
            value: formatPhone(venue.phone),
            onPress: () => void Linking.openURL(`tel:${venue.phone}`),
          },
        ]
      : []),
  ];
}
