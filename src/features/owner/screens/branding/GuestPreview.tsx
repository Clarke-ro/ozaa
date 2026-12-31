import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import type { MenuCategory, MenuDesignPreset, MenuItem, VenuePublic } from '@/lib/api/types';
import type { FullMenuStyle } from '@/lib/menuStyle';
import { MenuTemplatePreview, presetSpec, type MenuCardLayout } from '@/features/menu';
import { languageByCode, VenueHomeBody } from '@/features/venue';
import { tokens } from '@/theme/tokens';
import { Text } from '@/ui/Text';
import { ThemeProvider, themeFromAccent, useTheme, type FontPair } from '@/ui/theme';
import { Segmented } from '../../kit';
import { PhoneFrame } from '../menu/live/PhoneFrame';

type PreviewChannel = 'website' | 'table';
type TableStep = 'home' | 'menu';

/**
 * "What guests see": strictly mobile-first live preview of both selling channels
 * (Website Menu & Table Menu) rendered with the owner's unsaved template, layout, accent, font,
 * and dishes. On Table Menu, Step 1 previews the Table QR home list and Step 2 previews the menu.
 */
export function GuestPreview({
  venue,
  accent,
  font,
  dark,
  preset,
  layout,
  itemSort,
  categories,
  dishes,
}: {
  venue: VenuePublic;
  accent: string | null;
  font: FontPair;
  dark: boolean;
  preset: MenuDesignPreset;
  layout?: MenuCardLayout;
  itemSort?: FullMenuStyle['itemSort'];
  categories?: readonly MenuCategory[];
  dishes?: readonly MenuItem[];
}) {
  const owner = useTheme();
  const { t, i18n } = useTranslation();
  const [channel, setChannel] = useState<PreviewChannel>('website');
  const [tableStep, setTableStep] = useState<TableStep>('home');
  const guest = themeFromAccent(accent, font, dark ? 'dark' : 'light');

  const showingTableHome = channel === 'table' && tableStep === 'home';
  const spec = presetSpec(preset);
  const screenBg = showingTableHome ? guest.white : spec.tintPage && !dark ? guest.tint : guest.bg;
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
      topInset={34}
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
      layout={layout}
      itemSort={itemSort}
      channel={channel}
      tableCode="12"
      inPhone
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

        {channel === 'table' ? (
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
        ) : null}
      </View>

      <ThemeProvider theme={guest}>
        <PhoneFrame label={t('ownerBranding.preview')} screenBg={screenBg}>
          <ScrollView
            style={styles.fill}
            contentContainerStyle={[styles.scrollContent, { backgroundColor: screenBg }]}
            nestedScrollEnabled
            showsVerticalScrollIndicator={false}
          >
            {content}
          </ScrollView>
        </PhoneFrame>
      </ThemeProvider>

      <Text variant="caption" style={[styles.note, { color: owner.meta }]}>
        {previewUrl}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: tokens.space[3] },
  head: { gap: 2 },
  controls: { gap: tokens.space[2] },
  fill: { flex: 1 },
  scrollContent: { flexGrow: 1 },
  note: { textAlign: 'center' },
});
