import { useTranslation } from 'react-i18next';
import { useOwnerSession } from '@/features/session';
import { OwnerPage } from '../../chrome/OwnerPage';
import { useServicesPanel } from './ServicesPanel';

/** Direct /owner/services route; shares its body with Business > Services & Wi-Fi. */
export function ServicesScreen() {
  const { t } = useTranslation();
  const venueId = useOwnerSession((state) => state.venueId) ?? '';
  const { body, footer } = useServicesPanel(venueId, true);
  return (
    <OwnerPage title={t('ownerBusiness.tabs.services')} footer={footer}>
      {body}
    </OwnerPage>
  );
}
