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
import {
  defaultLayoutForPreset,
  MenuTemplatePreview,
  presetSpec,
  type MenuCardLayout,
} from '@/features/menu';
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
 * Right-column live mobile-first studio inside the Menu page:
 * On desktop (`sideBySide`), places compact customization controls (channel switch + visual
 * Template, Layout, Color, Font accordions + Customize link) directly beside the full-bleed
 * iPhone preview so the dish grid stays compact and the preview gets generous room.
 */
export function MenuStudioPreview({
  venue,
  categories,
  dishes,
  sideBySide = false,
  onCustomize,
}: {
  venue: VenueSettings;
  categories: readonly MenuCategory[];
  dishes: readonly MenuItem[];
  /** Place customization tools in a left rail directly beside the iPhone mockup. */
  sideBySide?: boolean;
  onCustomize: () => void;
}) {
  const { t, i18n } = useTranslation();
  const owner = useTheme();
  const client = useQueryClient();

  const savedStyle = menuStyleOf(venue.menuStyle);
  const [channel, setChannel] = useState<Channel>('website');
  const [tableStep, setTableStep] = useState<TableStep>('home');
  const [openMenu, setOpenMenu] = useState<StudioDropdown | null>(sideBySide ? 'template' : null);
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
  const spec = presetSpec(preset);
  const pageBg = spec.tintPage && !dark ? guest.tint : guest.bg;
  const screenBg = showingTableHome ? guest.white : pageBg;

  const tools: { id: StudioDropdown; label: string; value: string; dot?: string }[] = [
    {
      id: 'template',
      label: t('ownerMenu.studioBar.template'),
      value: t(`ownerBranding.design.${preset}`),
    },
    {
      id: 'layout',
      label: t('ownerMenu.studioBar.layout'),
      value: t(
        layout === 'grid' ? 'ownerMenu.studioBar.layoutGrid' : 'ownerMenu.studioBar.layoutList',
      ),
    },
    {
      id: 'color',
      label: t('ownerMenu.studioBar.color'),
      value: t(dark ? 'ownerMenu.studioBar.modeDark' : 'ownerMenu.studioBar.modeLight'),
      dot: accent,
    },
    {
      id: 'font',
      label: t('ownerMenu.studioBar.font'),
      value: t(`ownerBranding.fonts.${font}`),
    },
  ];

  const popoverProps = {
    preset,
    layout,
    accent,
    font,
    dark,
    onPreset: (next: MenuDesignPreset) => {
      applyPatch({ menuStyle: { preset: next, layout: defaultLayoutForPreset(next) } });
      if (!sideBySide) setOpenMenu(null);
    },
    onLayout: (next: MenuCardLayout) => {
      applyPatch({ menuStyle: { layout: next } });
      if (!sideBySide) setOpenMenu(null);
    },
    onAccent: (hex: string) => applyPatch({ accent: hex }),
    onDark: (isDark: boolean) =>
      applyPatch({ menuStyle: { colorScheme: isDark ? 'dark' : 'light' } }),
    onFont: (next: FontPair) => {
      applyPatch({ font: next });
      if (!sideBySide) setOpenMenu(null);
    },
  };

  const channelSwitch = (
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
          {
            id: 'website',
            label: t(
              sideBySide
                ? 'ownerMenu.studioBar.channelWebsite'
                : 'ownerBranding.previewChannel.website',
            ),
          },
          {
            id: 'table',
            label: t(
              sideBySide
                ? 'ownerMenu.studioBar.channelTable'
                : 'ownerBranding.previewChannel.table',
            ),
          },
        ]}
      />
      {channel === 'table' ? (
        <Segmented<TableStep>
          equal
          label={t('ownerBranding.tableStep.label')}
          value={tableStep}
          onChange={setTableStep}
          options={[
            {
              id: 'home',
              label: t(
                sideBySide ? 'ownerMenu.studioBar.tableHome' : 'ownerBranding.tableStep.home',
              ),
            },
            {
              id: 'menu',
              label: t(
                sideBySide ? 'ownerMenu.studioBar.tableMenu' : 'ownerBranding.tableStep.menu',
              ),
            },
          ]}
        />
      ) : null}
    </View>
  );

  const phone = (
    <ThemeProvider theme={guest}>
      <PhoneFrame label={t('ownerBranding.preview')} screenBg={screenBg}>
        <ScrollView
          style={styles.fill}
          contentContainerStyle={[styles.scrollContent, { backgroundColor: screenBg }]}
          nestedScrollEnabled
          showsVerticalScrollIndicator={false}
        >
          {showingTableHome ? (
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
              itemSort={savedStyle.itemSort}
              channel={channel}
              tableCode="12"
              inPhone
              onBackToTableHome={() => setTableStep('home')}
            />
          )}
        </ScrollView>
      </PhoneFrame>
    </ThemeProvider>
  );

  if (sideBySide) {
    return (
      <View style={styles.splitRow} testID="menu-studio-preview">
        <View style={styles.toolsRail}>
          {channelSwitch}
          <View style={styles.railStack}>
            {tools.map((tool) => {
              const on = openMenu === tool.id;
              return (
                <View key={tool.id} style={styles.railGroup}>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityState={{ expanded: on }}
                    onPress={() => toggle(tool.id)}
                    style={({ pressed }) => [
                      styles.railTrigger,
                      {
                        borderColor: on ? owner.text : owner.line,
                        backgroundColor: on || pressed ? owner.wash : owner.surface,
                      },
                    ]}
                  >
                    <View style={styles.railLeft}>
                      {tool.dot ? (
                        <View style={[styles.dot, { backgroundColor: tool.dot }]} />
                      ) : null}
                      <Text variant="caption" style={[styles.pillText, { color: owner.text }]}>
                        {tool.label}
                      </Text>
                    </View>
                    <View style={styles.railRight}>
                      <Text
                        variant="caption"
                        numberOfLines={1}
                        style={[styles.railValue, { color: owner.muted }]}
                      >
                        {tool.value}
                      </Text>
                      <ChevronDown
                        size={13}
                        color={owner.muted}
                        style={on ? styles.chevronOpen : undefined}
                      />
                    </View>
                  </Pressable>
                  {on ? <MenuStudioPopovers {...popoverProps} open={tool.id} inline /> : null}
                </View>
              );
            })}
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('ownerMenu.studioBar.customize')}
            onPress={onCustomize}
            style={({ pressed }) => [
              styles.railCustomize,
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
        <View style={styles.phoneCol}>{phone}</View>
      </View>
    );
  }

  return (
    <View style={styles.wrap} testID="menu-studio-preview">
      <View style={styles.bar}>
        {tools.map((pill) => {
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

      <MenuStudioPopovers {...popoverProps} open={openMenu} />
      {channelSwitch}
      {phone}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: tokens.space[3] },
  splitRow: { flexDirection: 'row', alignItems: 'flex-start', gap: tokens.space[4] },
  toolsRail: { width: 204, gap: tokens.space[2] + 2 },
  railStack: { gap: 6 },
  railGroup: { gap: 6 },
  railTrigger: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
    height: 36,
    paddingHorizontal: 10,
    borderRadius: 9,
    borderWidth: 1,
  },
  railLeft: { flexDirection: 'row', alignItems: 'center', gap: 6, flexShrink: 0 },
  railRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    flexShrink: 1,
    minWidth: 0,
  },
  railValue: { fontSize: 11.5, flexShrink: 1 },
  chevronOpen: { transform: [{ rotate: '180deg' }] },
  railCustomize: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    height: 34,
    borderRadius: 9,
    borderWidth: 1,
  },
  phoneCol: { flex: 1, minWidth: 0 },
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
  scrollContent: { flexGrow: 1 },
});
