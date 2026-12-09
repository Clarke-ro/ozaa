import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import type { VenueSettings } from '@/lib/api/types';
import { isPublished } from '@/lib/menuStyle';
import { STATUS_TONES } from '@/theme/palette';
import { tokens } from '@/theme/tokens';
import { Text } from '@/ui/Text';
import { fontFamily, useTheme } from '@/ui/theme';
import { useSaveVenue } from '../../data/useSaveVenue';
import { cardStyle, Toggle } from '../../kit';

/**
 * One slim line at the top of Menu: Publish menu, whether guests can see it, and the switch. The
 * link, Copy link and View menu live on QR codes and links (MenuLinkCard), so they are not
 * repeated here (Clarke, 9 Dec 2026). This is the only place to publish the menu.
 */
export function PublishMenuCard({ venue }: { venue: VenueSettings }) {
  const theme = useTheme();
  const { t } = useTranslation();
  const save = useSaveVenue(venue.id);
  const published = isPublished(venue);
  return (
    <View style={[cardStyle(theme), styles.card]}>
      <View style={styles.words}>
        <Text style={styles.title}>{t('ownerMenu.publish')}</Text>
        <Text
          style={[
            styles.state,
            { color: published ? STATUS_TONES[theme.scheme].success.line : theme.meta },
          ]}
        >
          {published ? t('ownerMenu.live.publishedShort') : t('ownerMenu.live.unpublishedShort')}
        </Text>
      </View>
      <Toggle
        value={published}
        label={t('ownerMenu.live.published')}
        onChange={(next) => save.mutate({ published: next })}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: tokens.space[3],
    paddingVertical: tokens.space[3],
    paddingHorizontal: tokens.space[4],
  },
  words: { flex: 1, minWidth: 0, gap: 2 },
  title: { fontSize: 15, lineHeight: 20, fontFamily: fontFamily.strong },
  state: { fontSize: 13, lineHeight: 18, fontFamily: fontFamily.strong },
});
