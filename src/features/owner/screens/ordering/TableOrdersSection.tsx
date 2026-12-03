import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ChefHat } from 'lucide-react-native';
import { useSaveVenue } from '../../data/useSaveVenue';
import { Section, SwitchRow } from '../../kit';

/**
 * Table orders: straight to the kitchen, or New until someone at the counter accepts them
 * (VenueSettings.tableOrdersToKitchen, off unless the owner turns it on). The switch saves at
 * once, apart from the menu-link settings below it, which have their own Save bar.
 */
export function TableOrdersSection({ venueId, saved }: { venueId: string; saved: boolean }) {
  const { t } = useTranslation();
  // Shows the new position while it saves; a failed save goes back to what the server has.
  const [picked, setPicked] = useState<boolean | null>(null);
  const save = useSaveVenue(venueId);
  const change = (on: boolean) => {
    setPicked(on);
    save.mutate({ tableOrdersToKitchen: on }, { onError: () => setPicked(null) });
  };
  return (
    <Section title={t('ownerOrdering.tableOrders')}>
      <SwitchRow
        icon={ChefHat}
        label={t('ownerOrdering.toKitchen')}
        hint={t('ownerOrdering.toKitchenHint')}
        value={picked ?? saved}
        onChange={change}
      />
    </Section>
  );
}
