import { Linking } from 'react-native';
import { useTranslation } from 'react-i18next';
import type { VenueSettings } from '@/lib/api/types';
import { env } from '@/lib/env';
import { isPublished } from '@/lib/menuStyle';
import { Button, SlimButtons } from '@/ui/Button';
import { useSaveVenue } from '../../data/useSaveVenue';
import { menuLink } from '../../desk/menuLink';

/**
 * Menu's header button before the ☰ menu (Clarke, 9 Dec 2026): "Publish menu" until guests can
 * see the menu, then "View menu", which opens it. Unpublishing lives in the ☰ menu, behind a
 * confirm, so it is never one stray tap away. Outlined: Add dish is the page's one filled button.
 */
export function PublishButton({ venue }: { venue: VenueSettings }) {
  const { t } = useTranslation();
  const save = useSaveVenue(venue.id);
  const published = isPublished(venue);
  return (
    // Slim like the other header buttons (40 px).
    <SlimButtons.Provider value>
      {published ? (
        <Button
          label={t('ownerMenu.viewMenu')}
          tone="secondary"
          size="md"
          onPress={() => void Linking.openURL(menuLink(env.EXPO_PUBLIC_SITE_URL, venue.slug))}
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
