import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Megaphone } from 'lucide-react-native';
import type { MenuCategory, MenuItem, VenueSettings } from '@/lib/api/types';
import { menuStyleOf } from '@/lib/menuStyle';
import { tokens } from '@/theme/tokens';
import { Text } from '@/ui/Text';
import { guestFont, ThemeProvider, themeFromAccent, useTheme, type FontPair } from '@/ui/theme';
import { MenuTemplatePreview, presetSpec } from '@/features/menu';
import { languageByCode, VenueHomeBody } from '@/features/venue';
import type { NoticeDraft } from '../../desk/noticeForm';
import { Segmented } from '../../kit';
import { PhoneFrame } from '../menu/live/PhoneFrame';

/**
 * "What guests see" beside the store notice: lets owners preview the banner and popup over
 * either their Website Menu (in their active menu template) or their Table QR first list page.
 */
export function NoticePreview({
  venue,
  categories,
  dishes,
  banner,
  popup,
}: {
  venue: VenueSettings;
  categories?: readonly MenuCategory[];
  dishes?: readonly MenuItem[];
  banner: NoticeDraft;
  popup: NoticeDraft;
}) {
  const theme = useTheme();
  const { t, i18n } = useTranslation();
  const [channel, setChannel] = useState<'website' | 'table'>('website');
  const style = menuStyleOf(venue.menuStyle);
  const dark = style.colorScheme === 'dark';
  const guest = themeFromAccent(
    venue.theme.accent,
    (venue.theme.fontPair ?? 'cravins') as FontPair,
    dark ? 'dark' : 'light',
  );
  const spec = presetSpec(style.preset);
  const screenBg =
    channel === 'table' ? guest.white : spec.tintPage && !dark ? guest.tint : guest.bg;
  const showBanner = banner.enabled && banner.text.trim();
  const showPopup = popup.enabled && popup.text.trim();

  return (
    <View style={styles.wrap}>
      <Text variant="title" accessibilityRole="header">
        {t('ownerNotice.guestsSee')}
      </Text>
      <Segmented<'website' | 'table'>
        equal
        label={t('ownerBranding.previewChannel.label')}
        value={channel}
        onChange={setChannel}
        options={[
          { id: 'website', label: t('ownerBranding.previewChannel.website') },
          { id: 'table', label: t('ownerBranding.previewChannel.table') },
        ]}
      />
      <ThemeProvider theme={guest}>
        <PhoneFrame label={t('ownerNotice.guestsSee')} screenBg={screenBg}>
          <View style={styles.screen} pointerEvents="none" accessibilityElementsHidden>
            {showBanner ? (
              <View style={[styles.banner, { backgroundColor: guest.tint }]}>
                <Megaphone size={14} color={guest.badgeInk} />
                <Text style={[styles.bannerText, { color: guest.badgeInk }]} numberOfLines={1}>
                  {banner.text.trim()}
                </Text>
              </View>
            ) : null}
            <ScrollView
              style={styles.fill}
              contentContainerStyle={[styles.scrollContent, { backgroundColor: screenBg }]}
              scrollEnabled={false}
            >
              {channel === 'website' ? (
                <MenuTemplatePreview
                  venue={venue}
                  categories={categories}
                  dishes={dishes}
                  preset={style.preset}
                  layout={venue.menuStyle?.layout}
                  itemSort={style.itemSort}
                  channel="website"
                  inPhone={!showBanner}
                />
              ) : (
                <VenueHomeBody
                  venue={venue}
                  tableCode="12"
                  topInset={showBanner ? tokens.space[1] : 34}
                  languageLabel={languageByCode(i18n.language).label}
                  onOpen={() => undefined}
                />
              )}
            </ScrollView>
            {showPopup ? (
              <View style={[styles.dim, { backgroundColor: guest.scrim }]}>
                <View style={[styles.popup, { backgroundColor: guest.surface }]}>
                  {popup.title.trim() ? (
                    <Text variant="title" style={{ color: guest.text }}>
                      {popup.title.trim()}
                    </Text>
                  ) : null}
                  <Text variant="body" style={{ color: guest.text }}>
                    {popup.text}
                  </Text>
                  <View style={[styles.ok, { backgroundColor: guest.fill }]}>
                    <Text style={[styles.okText, { color: guest.onFill }]}>
                      {t('ownerNotice.ok')}
                    </Text>
                  </View>
                </View>
              </View>
            ) : null}
          </View>
        </PhoneFrame>
      </ThemeProvider>
      <Text style={[styles.caption, { color: theme.meta }]}>{t('ownerNotice.previewNote')}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: tokens.space[3] },
  screen: { flex: 1 },
  fill: { flex: 1 },
  scrollContent: { flexGrow: 1 },
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: tokens.space[2],
    paddingTop: 38,
    paddingBottom: tokens.space[2],
    paddingHorizontal: tokens.space[3],
  },
  bannerText: { flex: 1, fontSize: 12, lineHeight: 16, fontFamily: guestFont.strong },
  dim: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    alignItems: 'center',
    justifyContent: 'center',
    padding: tokens.space[5],
  },
  popup: { alignSelf: 'stretch', borderRadius: 16, padding: tokens.space[4], gap: tokens.space[2] },
  ok: {
    marginTop: tokens.space[2],
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  okText: { fontSize: 14, lineHeight: 18, fontFamily: guestFont.strong },
  caption: { fontSize: 13, lineHeight: 18, textAlign: 'center' },
});
