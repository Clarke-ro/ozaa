import { useTranslation } from 'react-i18next';
import type { VenueSettings } from '@/lib/api/types';
import { isPublished } from '@/lib/menuStyle';
import { Button, SlimButtons } from '@/ui/Button';
import { useSaveVenue } from '../../data/useSaveVenue';

/**
 * Menu's header Publish / Unpublish toggle button: shows "Unpublish menu" when live (opening the
 * confirm dialog) and "Publish menu" when unpublished. Outlined so Add dish remains the one filled
 * primary button on the screen.
 */
export function PublishButton({
  venue,
  onUnpublish,
}: {
  venue: VenueSettings;
  onUnpublish: () => void;
}) {
  const { t } = useTranslation();
  const save = useSaveVenue(venue.id);
  const published = isPublished(venue);
  return (
    // Slim like the other header buttons (40 px).
    <SlimButtons.Provider value>
      {published ? (
        <Button
          label={t('ownerMenu.unpublish')}
          tone="secondary"
          size="md"
          loading={save.isPending}
          onPress={onUnpublish}
        />
      ) : (
        <Button
          label={t('ownerMenu.publish')}
          tone="secondary"
          size="md"
          loading={save.isPending}
          onPress={() => save.mutate({ published: true })}
        />
      )}
    </SlimButtons.Provider>
  );
}
