import { useTranslation } from 'react-i18next';
import { useOwnerSession } from '@/features/session';
import { OwnerPage } from '../../chrome/OwnerPage';
import { SocialsContent } from './SocialsContent';

/** Direct /owner/socials route; shares its body with Business > Socials. */
export function SocialsScreen() {
  const { t } = useTranslation();
  const venueId = useOwnerSession((state) => state.venueId) ?? '';
  return (
    <OwnerPage title={t('ownerPages.socialsTitle')}>
      <SocialsContent venueId={venueId} />
    </OwnerPage>
  );
}
