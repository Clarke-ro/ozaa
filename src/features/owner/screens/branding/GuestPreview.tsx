import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import type { MenuCategory, MenuDesignPreset, MenuItem, VenuePublic } from '@/lib/api/types';
import { MenuTemplatePreview } from '@/features/menu';
import { languageByCode, VenueHomeBody } from '@/features/venue';
import { tokens } from '@/theme/tokens';
import { Text } from '@/ui/Text';
import { ThemeProvider, themeFromAccent, useTheme, type FontPair } from '@/ui/theme';
import { Segmented } from '../../kit';
import { PhoneFrame } from '../menu/live/PhoneFrame';

type PreviewChannel = 'website' | 'table';
type TableStep = 'home' | 'menu';
type PreviewDevice = 'mobile' | 'web';

/**
 * "What guests see": live preview of both selling channels (Website Menu & Table Menu)
 * across Mobile and Web, rendered with the owner's unsaved template, accent, font, and dishes.
 * On Table Menu, Step 1 always previews the Table QR first list page (VenueHomeBody) and tapping
 * Menu (or switching to Step 2) previews the chosen menu template.
 */
export function GuestPreview({
  venue,
  accent,
  font,
  dark,
  preset,
  categories,
  dishes,
}: {
  venue: VenuePublic;
  accent: string | null;
  font: FontPair;
  dark: boolean;
  preset: MenuDesignPreset;
  categories?: readonly MenuCategory[];
  dishes?: readonly MenuItem[];
}) {
  const owner = useTheme();
  const { t, i18n } = useTranslation();
  const [channel, setChannel] = useState<PreviewChannel>('website');
  const [tableStep, setTableStep] = useState<TableStep>('home');
  const [device, setDevice] = useState<PreviewDevice>('mobile');
  const guest = themeFromAccent(accent, font, dark ? 'dark' : 'light');

  const showingTableHome = channel === 'table' && tableStep === 'home';
  const previewUrl =
    channel === 'website'
      ? `cravins.app/${venue.slug}`
      : showingTableHome
        ? `cravins.app/${venue.slug}/t/12`
        : `cravins.app/${venue.slug}/menu`;

  const content = showingTableHome ? (
    <VenueHomeBody
      venue={venue}
      tableCode="12"
      topInset={tokens.space[2]}
      languageLabel={languageByCode(i18n.language).label}
      onOpen={(id) => {
        if (id === 'menu') setTableStep('menu');
      }}
    />
  ) : (
    <MenuTemplatePreview
      venue={venue}
      categories={categories}
      dishes={dishes}
      preset={preset}
      channel={channel}
      device={device}
      tableCode="12"
      onBackToTableHome={() => setTableStep('home')}
    />
  );

  return (
    <View style={styles.wrap}>
      <View style={styles.head}>
        <Text variant="title" accessibilityRole="header">
          {t('ownerBranding.guestsSee')}
        </Text>
        <Text variant="caption" style={{ color: owner.muted }}>
          {t(
            channel === 'website'
              ? 'ownerBranding.previewWebsiteHint'
              : 'ownerBranding.previewTableHint',
            { template: t(`ownerBranding.design.${preset}`) },
          )}
        </Text>
      </View>

      <View style={styles.controls}>
        <Segmented<PreviewChannel>
          equal
          label={t('ownerBranding.previewChannel.label')}
          value={channel}
          onChange={(next) => {
            setChannel(next);
            if (next === 'table') setTableStep('home');
          }}
          options={[
            { id: 'website', label: t('ownerBranding.previewChannel.website') },
            { id: 'table', label: t('ownerBranding.previewChannel.table') },
          ]}
        />

        <View style={styles.subControls}>
          {channel === 'table' ? (
            <View style={styles.flex}>
              <Segmented<TableStep>
                equal
                label={t('ownerBranding.tableStep.label')}
                value={tableStep}
                onChange={setTableStep}
                options={[
                  { id: 'home', label: t('ownerBranding.tableStep.home') },
                  { id: 'menu', label: t('ownerBranding.tableStep.menu') },
                ]}
              />
            </View>
          ) : null}
          <View style={channel === 'table' ? styles.deviceCompact : styles.flex}>
            <Segmented<PreviewDevice>
              equal
              label={t('ownerBranding.previewDevice.label')}
              value={device}
              onChange={setDevice}
              options={[
                { id: 'mobile', label: t('ownerBranding.previewDevice.mobile') },
                { id: 'web', label: t('ownerBranding.previewDevice.web') },
              ]}
            />
          </View>
        </View>
      </View>

      <ThemeProvider theme={guest}>
        {device === 'mobile' ? (
          <PhoneFrame label={t('ownerBranding.preview')}>
            <ScrollView
              style={styles.fill}
              nestedScrollEnabled
              showsVerticalScrollIndicator={false}
            >
              {content}
            </ScrollView>
          </PhoneFrame>
        ) : (
          <View
            accessibilityLabel={t('ownerBranding.preview')}
            style={[styles.browser, { borderColor: owner.line, backgroundColor: guest.bg }]}
          >
            <View
              style={[
                styles.browserBar,
                { borderBottomColor: owner.line, backgroundColor: owner.wash },
              ]}
            >
              <View style={styles.dots}>
                <View style={[styles.dot, { backgroundColor: '#EF4444' }]} />
                <View style={[styles.dot, { backgroundColor: '#F59E0B' }]} />
                <View style={[styles.dot, { backgroundColor: '#22C55E' }]} />
              </View>
              <View
                style={[styles.urlPill, { backgroundColor: owner.white, borderColor: owner.line }]}
              >
                <Text
                  variant="caption"
                  numberOfLines={1}
                  style={{ color: owner.muted, fontSize: 11 }}
                >
                  {previewUrl}
                </Text>
              </View>
            </View>
            <ScrollView style={styles.browserBody} nestedScrollEnabled>
              {showingTableHome ? <View style={styles.webTableHome}>{content}</View> : content}
            </ScrollView>
          </View>
        )}
      </ThemeProvider>

      <Text variant="caption" style={[styles.note, { color: owner.meta }]}>
        {t('ownerBranding.previewNote')}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: tokens.space[3] },
  head: { gap: 2 },
  controls: { gap: tokens.space[2] },
  subControls: { flexDirection: 'row', gap: tokens.space[2], alignItems: 'center' },
  flex: { flex: 1, minWidth: 0 },
  deviceCompact: { width: 150 },
  fill: { flex: 1 },
  browser: {
    width: '100%',
    height: 680,
    borderRadius: 16,
    borderWidth: 1,
    overflow: 'hidden',
    boxShadow: '0 10px 28px rgba(17, 17, 17, 0.08)',
  },
  browserBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: tokens.space[2],
    paddingHorizontal: tokens.space[3],
    paddingVertical: tokens.space[2],
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  dots: { flexDirection: 'row', gap: 5 },
  dot: { width: 8, height: 8, borderRadius: 4, opacity: 0.75 },
  urlPill: {
    flex: 1,
    borderRadius: 99,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 10,
    paddingVertical: 3,
  },
  browserBody: { flex: 1 },
  webTableHome: { maxWidth: 400, width: '100%', alignSelf: 'center' },
  note: { textAlign: 'center' },
});
