import { Linking, StyleSheet, View } from 'react-native';
import * as Clipboard from 'expo-clipboard';
import { useTranslation } from 'react-i18next';
import { Link2 } from 'lucide-react-native';
import type { VenueSettings } from '@/lib/api/types';
import { env } from '@/lib/env';
import { isPublished } from '@/lib/menuStyle';
import { STATUS_TONES } from '@/theme/palette';
import { tokens } from '@/theme/tokens';
import { Button } from '@/ui/Button';
import { Text } from '@/ui/Text';
import { fontFamily, useTheme } from '@/ui/theme';
import { useSaveVenue } from '../../data/useSaveVenue';
import { menuLink } from '../../desk/menuLink';
import { cardStyle, toast, Toggle } from '../../kit';

/**
 * One slim line at the top of Menu: the menu link, whether it is published, Copy link, View menu
 * and the publish switch. It used to sit under the guest preview; the previews went with the grid
 * redesign (Clarke, 9 Dec 2026), and this is still the only place to publish the menu.
 */
export function MenuLinkStatus({ venue }: { venue: VenueSettings }) {
  const theme = useTheme();
  const { t } = useTranslation();
  const save = useSaveVenue(venue.id);
  const url = menuLink(env.EXPO_PUBLIC_SITE_URL, venue.slug);
  const shown = url.replace(/^https?:\/\//, '');
  const published = isPublished(venue);
  const copy = async () => {
    const ok = await Clipboard.setStringAsync(url);
    if (ok) toast.success(t('ownerTables.copied'));
    else toast.error(t('ownerTables.copyFailed'));
  };
  return (
    <View style={[cardStyle(theme), styles.card]}>
      <Link2 size={20} color={theme.text} />
      <View style={styles.words}>
        <Text style={styles.url} selectable numberOfLines={1}>
          {shown}
        </Text>
        <Text
          style={[
            styles.state,
            { color: published ? STATUS_TONES[theme.scheme].success.line : theme.meta },
          ]}
        >
          {published ? t('ownerMenu.live.publishedShort') : t('ownerMenu.live.unpublishedShort')}
        </Text>
      </View>
      <View style={styles.actions}>
        <Button
          label={t('ownerTables.copyLink')}
          tone="secondary"
          size="md"
          onPress={() => void copy()}
        />
        <Button
          label={t('ownerMenu.live.view')}
          tone="secondary"
          size="md"
          onPress={() => void Linking.openURL(url)}
        />
        <Toggle
          value={published}
          label={t('ownerMenu.live.published')}
          onChange={(next) => save.mutate({ published: next })}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  // One line on wide screens; on a phone the buttons and switch drop under the link.
  card: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: tokens.space[3],
    paddingVertical: tokens.space[3],
    paddingHorizontal: tokens.space[4],
  },
  words: { flex: 1, minWidth: 200, gap: 2 },
  url: { fontSize: 15, lineHeight: 20, fontFamily: fontFamily.strong },
  state: { fontSize: 13, lineHeight: 18, fontFamily: fontFamily.strong },
  actions: { flexDirection: 'row', alignItems: 'center', gap: tokens.space[2] },
});
