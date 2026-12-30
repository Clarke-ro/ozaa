import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import type { VenueSettings } from '@/lib/api/types';
import { menuStyleOf } from '@/lib/menuStyle';
import { tokens } from '@/theme/tokens';
import { Text } from '@/ui/Text';
import { fontFamily, ThemeProvider, themeFromAccent, useTheme, type FontPair } from '@/ui/theme';
import { MenuTemplatePreview } from '@/features/menu';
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
  banner,
  popup,
}: {
  venue: VenueSettings;
  banner: NoticeDraft;
  popup: NoticeDraft;
}) {
  const theme = useTheme();
  const { t, i18n } = useTranslation();
  const [channel, setChannel] = useState<'website' | 'table'>('website');
  const style = menuStyleOf(venue.menuStyle);
  const guest = themeFromAccent(
    venue.theme.accent,
    (venue.theme.fontPair ?? 'cravins') as FontPair,
    style.colorScheme === 'dark' ? 'dark' : 'light',
  );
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
        <PhoneFrame label={t('ownerNotice.guestsSee')}>
          <View style={styles.screen} pointerEvents="none" accessibilityElementsHidden>
            {showBanner ? (
              <View style={[styles.banner, { backgroundColor: guest.fill }]}>
                <Text style={[styles.bannerText, { color: guest.onFill }]} numberOfLines={1}>
                  {`${banner.text.trim()} · ${banner.text.trim()} · ${banner.text.trim()}`}
                </Text>
              </View>
            ) : null}
            <ScrollView style={styles.fill} scrollEnabled={false}>
              {channel === 'website' ? (
                <MenuTemplatePreview
                  venue={venue}
                  preset={style.preset}
                  channel="website"
                  device="mobile"
                />
              ) : (
                <VenueHomeBody
                  venue={venue}
                  tableCode="12"
                  topInset={showBanner ? 0 : tokens.space[8]}
                  languageLabel={languageByCode(i18n.language).label}
                  onOpen={() => undefined}
                />
              )}
            </ScrollView>
            {showPopup ? (
              <View style={[styles.dim, { backgroundColor: guest.scrim }]}>
                <View style={[styles.popup, { backgroundColor: guest.surface }]}>
                  {popup.title.trim() ? (
                    <Text style={[styles.kicker, { color: guest.ink }]}>
                      {popup.title.toUpperCase()}
                    </Text>
                  ) : null}
                  <Text style={[styles.popupText, { fontFamily: guest.displayFont }]}>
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
  banner: { marginTop: 44, paddingVertical: 8, paddingHorizontal: tokens.space[3] },
  bannerText: { fontSize: 12, lineHeight: 16, fontFamily: fontFamily.strong },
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
  popup: { alignSelf: 'stretch', borderRadius: 14, padding: tokens.space[4], gap: tokens.space[2] },
  kicker: { fontSize: 11, lineHeight: 14, fontFamily: fontFamily.strong, letterSpacing: 0.8 },
  popupText: { fontSize: 17, lineHeight: 22, fontFamily: fontFamily.strong },
  ok: {
    marginTop: tokens.space[2],
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  okText: { fontSize: 14, lineHeight: 18, fontFamily: fontFamily.strong },
  caption: { fontSize: 13, lineHeight: 18, textAlign: 'center' },
});
