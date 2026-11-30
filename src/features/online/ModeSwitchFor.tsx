import { useTranslation } from 'react-i18next';
import type { VenuePublic } from '@/lib/api/types';
import { pesewas } from '@/lib/brand';
import { DEFAULT_CURRENCY, formatMoney } from '@/lib/money';
import { onlineOrderingOf } from '@/lib/onlineOrdering';
import { chosenMode, ModeSwitch, modeChoices, orderMode, useOrderMode } from '@/features/orders';

/**
 * The online page's Pickup / Delivery switch for this venue (BUILD.md 5b.7). Shown only when the
 * venue offers both; checkout opens on the same choice. On phones each part says how long or
 * what it costs.
 */
export function ModeSwitchFor({
  venue,
  compact = false,
}: {
  venue: VenuePublic;
  compact?: boolean;
}) {
  const { t } = useTranslation();
  const settings = onlineOrderingOf(venue.onlineOrdering);
  const chosen = useOrderMode((state) => chosenMode(state, venue.slug));
  const setMode = useOrderMode((state) => state.setMode);
  if (modeChoices(settings).length < 2) return null;
  const fee = settings.delivery.minimumFeePesewas;
  return (
    <ModeSwitch
      compact={compact}
      value={orderMode(chosen, settings)}
      onChange={(mode) => setMode(venue.slug, mode)}
      sub={
        compact
          ? undefined
          : (mode) =>
              mode === 'pickup'
                ? t('online.readyIn', { minutes: settings.pickup.prepMinutes })
                : fee > 0
                  ? t('online.feeFrom', {
                      amount: formatMoney(pesewas(fee), venue.currency ?? DEFAULT_CURRENCY),
                    })
                  : null
      }
    />
  );
}
