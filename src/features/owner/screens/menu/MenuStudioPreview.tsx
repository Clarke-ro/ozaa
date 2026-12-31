import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import ChevronDown from 'lucide-react-native/icons/chevron-down';
import SlidersHorizontal from 'lucide-react-native/icons/sliders-horizontal';
import { api } from '@/lib/api';
import type {
  MenuCategory,
  MenuDesignPreset,
  MenuItem,
  MenuStyle,
  VenueSettings,
} from '@/lib/api/types';
import { defaultLayoutForPreset, MenuTemplatePreview, type MenuCardLayout } from '@/features/menu';
import { languageByCode, VenueHomeBody } from '@/features/venue';
import { menuStyleOf } from '@/lib/menuStyle';
import { tokens } from '@/theme/tokens';
import { Text } from '@/ui/Text';
import { ThemeProvider, themeFromAccent, useTheme, type FontPair } from '@/ui/theme';
import { ownerKeys } from '../../data/keys';
import { Segmented, toast } from '../../kit';
import { PhoneFrame } from './live/PhoneFrame';
import { MenuStudioPopovers, type StudioDropdown } from './MenuStudioPopovers';

type Channel = 'website' | 'table';
type TableStep = 'home' | 'menu';

/**
 * Right-column live mobile-first preview inside the 2-column Menu Studio:
 * compact Cravins visual dropdowns (Template, Layout, Color, Font, Customize) directly above
 * a live phone frame showing both Website Menu and Table Menu with zero wordy inline copy.
 */
export function MenuStudioPreview({
  venue,
  categories,
  dishes,
  onCustomize,
}: {
  venue: VenueSettings;
  categories: readonly MenuCategory[];
  dishes: readonly MenuItem[];
  onCustomize: () => void;
}) {
  const { t, i18n } = useTranslation();
  const owner = useTheme();
  const client = useQueryClient();

  const savedStyle = menuStyleOf(venue.menuStyle);
  const [channel, setChannel] = useState<Channel>('website');
  const [tableStep, setTableStep] = useState<TableStep>('home');
  const [openMenu, setOpenMenu] = useState<StudioDropdown | null>(null);
  const [override, setOverride] = useState<{
    accent?: string;
    font?: FontPair;
    menuStyle?: Partial<MenuStyle>;
  }>({});

  const accent = override.accent ?? venue.theme.accent ?? tokens.color.primary.hex;
  const font = (override.font ?? venue.theme.fontPair ?? 'cravins') as FontPair;
  const preset = (override.menuStyle?.preset ?? savedStyle.preset) as MenuDesignPreset;
  const layout: MenuCardLayout =
    override.menuStyle?.layout ?? venue.menuStyle?.layout ?? defaultLayoutForPreset(preset);
  const scheme = override.menuStyle?.colorScheme ?? savedStyle.colorScheme;
  const dark = scheme === 'dark';

  const saveStyle = useMutation({
    mutationFn: async (patch: {
      accent?: string;
      font?: FontPair;
      menuStyle?: Partial<MenuStyle>;
    }) => {
      if (patch.accent !== undefined || patch.font !== undefined) {
        await api.ownerSetTheme(venue.id, {
          accent: patch.accent ?? accent,
          fontPair: patch.font ?? font,
        });
      }
      if (patch.menuStyle) {
        await api.ownerUpdateVenue(venue.id, {
          menuStyle: { ...savedStyle, ...override.menuStyle, ...patch.menuStyle },
        });
      }
    },
    onSuccess: () => {
      setOverride({});
      void client.invalidateQueries({ queryKey: ownerKeys.venue(venue.id) });
    },
    onError: () => {
      setOverride({});
      toast.error(t('ownerKit.saveFailed'));
    },
  });

  const applyPatch = (patch: {
    accent?: string;
    font?: FontPair;
    menuStyle?: Partial<MenuStyle>;
  }) => {
    setOverride((prev) => ({
      accent: patch.accent ?? prev.accent,
      font: patch.font ?? prev.font,
      menuStyle: patch.menuStyle ? { ...prev.menuStyle, ...patch.menuStyle } : prev.menuStyle,
    }));
    saveStyle.mutate(patch);
  };

  const toggle = (id: StudioDropdown) => setOpenMenu((cur) => (cur === id ? null : id));
  const guest = themeFromAccent(accent, font, dark ? 'dark' : 'light');
  const showingTableHome = channel === 'table' && tableStep === 'home';

  const pills: { id: StudioDropdown; label: string; dot?: string }[] = [
    { id: 'template', label: t('ownerMenu.studioBar.template') },
    { id: 'layout', label: t('ownerMenu.studioBar.layout') },
    { id: 'color', label: t('ownerMenu.studioBar.color'), dot: accent },
    { id: 'font', label: t('ownerMenu.studioBar.font') },
  ];

  return (
    <View style={styles.wrap} testID="menu-studio-preview">
      <View style={styles.bar}>
        {pills.map((pill) => {
          const on = openMenu === pill.id;
          return (
            <Pressable
              key={pill.id}
              accessibilityRole="button"
              accessibilityState={{ expanded: on }}
              onPress={() => toggle(pill.id)}
              style={({ pressed }) => [
                styles.pill,
                {
                  borderColor: on ? owner.text : owner.line,
                  backgroundColor: on || pressed ? owner.wash : owner.surface,
                },
              ]}
            >
              {pill.dot ? <View style={[styles.dot, { backgroundColor: pill.dot }]} /> : null}
              <Text variant="caption" style={[styles.pillText, { color: owner.text }]}>
                {pill.label}
              </Text>
              <ChevronDown size={13} color={owner.muted} />
            </Pressable>
          );
        })}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('ownerMenu.studioBar.customize')}
          onPress={onCustomize}
          style={({ pressed }) => [
            styles.pill,
            {
              borderColor: owner.line,
              backgroundColor: pressed ? owner.wash : owner.surface,
            },
          ]}
        >
          <SlidersHorizontal size={13} color={owner.text} />
          <Text variant="caption" style={[styles.pillText, { color: owner.text }]}>
            {t('ownerMenu.studioBar.customize')}
          </Text>
        </Pressable>
      </View>

      <MenuStudioPopovers
        open={openMenu}
        preset={preset}
        layout={layout}
        accent={accent}
        font={font}
        dark={dark}
        onPreset={(next) => {
          applyPatch({ menuStyle: { preset: next, layout: defaultLayoutForPreset(next) } });
          setOpenMenu(null);
        }}
        onLayout={(next) => {
          applyPatch({ menuStyle: { layout: next } });
          setOpenMenu(null);
        }}
        onAccent={(hex) => applyPatch({ accent: hex })}
        onDark={(isDark) => applyPatch({ menuStyle: { colorScheme: isDark ? 'dark' : 'light' } })}
        onFont={(next) => {
          applyPatch({ font: next });
          setOpenMenu(null);
        }}
      />

      <View style={styles.channelRow}>
        <Segmented<Channel>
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
        <PhoneFrame label={t('ownerBranding.preview')}>
          <ScrollView style={styles.fill} nestedScrollEnabled showsVerticalScrollIndicator={false}>
            {showingTableHome ? (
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
                layout={layout}
                itemSort={savedStyle.itemSort}
                channel={channel}
                tableCode="12"
                onBackToTableHome={() => setTableStep('home')}
              />
            )}
          </ScrollView>
        </PhoneFrame>
      </ThemeProvider>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: tokens.space[3] },
  bar: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    height: 32,
    borderRadius: 8,
    borderWidth: 1,
  },
  dot: { width: 10, height: 10, borderRadius: 5 },
  pillText: { fontSize: 12.5, fontWeight: '600' },
  channelRow: { gap: tokens.space[2] },
  fill: { flex: 1 },
});
