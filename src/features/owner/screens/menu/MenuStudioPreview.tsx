import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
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
import { menuStyleOf, type FullMenuStyle } from '@/lib/menuStyle';
import { tokens } from '@/theme/tokens';
import { Text } from '@/ui/Text';
import { ThemeProvider, themeFromAccent, useTheme, type FontPair } from '@/ui/theme';
import { ownerKeys } from '../../data/keys';
import { Segmented, toast } from '../../kit';
import { PhoneFrame } from './live/PhoneFrame';
import type { BrandPreviewPatch } from './MenuStudioBrandPane';
import { MenuStudioCustomizePane } from './MenuStudioCustomizePane';
import { MenuStudioDock } from './MenuStudioDock';
import type { StudioTool } from './menuStudioLayout';

type Channel = 'website' | 'table';
type TableStep = 'home' | 'menu';

/**
 * Live mobile-first preview studio on the right of MenuScreen:
 * - Collapsed (`customizing = false`): full-bleed iPhone preview with a clean Website/Table +
 *   Customize bar above it, and the narrow right-hand vertical icon dock card on its right.
 * - Expanded (`customizing = true`): the dish grid collapses to the left edge, the iPhone preview
 *   shifts left, and the right-hand dock expands into the full Customize Studio (Templates, Layout,
 *   Color, Font, Brand, and inline live Reorder dishes).
 */
export function MenuStudioPreview({
  venue,
  categories,
  dishes,
  customizing,
  activeTool,
  onToggleCustomize,
  onPickTool,
  onReorderDishes,
  onSections,
  onPrintMenu,
}: {
  venue: VenueSettings;
  categories: readonly MenuCategory[];
  dishes: readonly MenuItem[];
  customizing: boolean;
  activeTool: StudioTool;
  onToggleCustomize: () => void;
  onPickTool: (tool: StudioTool) => void;
  onReorderDishes: (sectionDishes: MenuItem[], orderedIds: string[]) => void;
  onSections: () => void;
  onPrintMenu?: () => void;
}) {
  const { t, i18n } = useTranslation();
  const owner = useTheme();
  const client = useQueryClient();

  const savedStyle = menuStyleOf(venue.menuStyle);
  const [channel, setChannel] = useState<Channel>('website');
  const [tableStep, setTableStep] = useState<TableStep>('home');
  const [brandPreview, setBrandPreview] = useState<BrandPreviewPatch | null>(null);
  const [override, setOverride] = useState<{
    accent?: string;
    font?: FontPair;
    menuStyle?: Partial<MenuStyle>;
  }>({});
  const liveVenue: VenueSettings = brandPreview ? { ...venue, ...brandPreview } : venue;

  const accent = override.accent ?? venue.theme.accent ?? tokens.color.primary.hex;
  const font = (override.font ?? venue.theme.fontPair ?? 'cravins') as FontPair;
  const preset = (override.menuStyle?.preset ?? savedStyle.preset) as MenuDesignPreset;
  const layout: MenuCardLayout =
    override.menuStyle?.layout ?? venue.menuStyle?.layout ?? defaultLayoutForPreset(preset);
  const itemSort: FullMenuStyle['itemSort'] =
    (override.menuStyle?.itemSort as FullMenuStyle['itemSort'] | undefined) ?? savedStyle.itemSort;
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

  const guest = themeFromAccent(accent, font, dark ? 'dark' : 'light');
  const showingTableHome = channel === 'table' && tableStep === 'home';
  const spec = presetSpec(preset);
  const pageBg = spec.tintPage && !dark ? guest.tint : guest.bg;
  const screenBg = showingTableHome ? guest.white : pageBg;

  return (
    <View style={styles.root} testID="menu-studio-preview">
      <View style={styles.phoneCol}>
        <View style={styles.previewBar}>
          <View style={styles.channelSlot}>
            <Segmented<Channel>
              equal
              label={t('ownerBranding.previewChannel.label')}
              value={channel}
              onChange={(next) => {
                setChannel(next);
                if (next === 'table') setTableStep('home');
              }}
              options={[
                { id: 'website', label: t('ownerMenu.studioBar.channelWebsite') },
                { id: 'table', label: t('ownerMenu.studioBar.channelTable') },
              ]}
            />
          </View>
          {!customizing ? (
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ expanded: false }}
              onPress={onToggleCustomize}
              style={({ pressed }) => [
                styles.customizeBtn,
                {
                  borderColor: owner.line,
                  backgroundColor: pressed ? owner.wash : owner.surface,
                },
              ]}
            >
              <SlidersHorizontal size={14} color={owner.text} strokeWidth={2} />
              <Text variant="caption" style={[styles.customizeText, { color: owner.text }]}>
                {t('ownerMenu.studioBar.customize')}
              </Text>
            </Pressable>
          ) : null}
        </View>

        {channel === 'table' ? (
          <Segmented<TableStep>
            equal
            label={t('ownerBranding.tableStep.label')}
            value={tableStep}
            onChange={setTableStep}
            options={[
              { id: 'home', label: t('ownerMenu.studioBar.tableHome') },
              { id: 'menu', label: t('ownerMenu.studioBar.tableMenu') },
            ]}
          />
        ) : null}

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
                  venue={liveVenue}
                  tableCode="12"
                  topInset={34}
                  languageLabel={languageByCode(i18n.language).label}
                  onOpen={(id) => {
                    if (id === 'menu') setTableStep('menu');
                  }}
                />
              ) : (
                <MenuTemplatePreview
                  venue={liveVenue}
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
              )}
            </ScrollView>
          </PhoneFrame>
        </ThemeProvider>
      </View>

      {customizing ? (
        <View
          style={[styles.expandedCard, { backgroundColor: owner.surface, borderColor: owner.line }]}
        >
          <MenuStudioDock
            expanded
            activeTool={activeTool}
            accent={accent}
            onToggleExpand={onToggleCustomize}
            onPickTool={onPickTool}
            onSections={onSections}
            onPrintMenu={onPrintMenu}
          />
          <MenuStudioCustomizePane
            tool={activeTool}
            venue={venue}
            preset={preset}
            layout={layout}
            itemSort={itemSort}
            accent={accent}
            font={font}
            dark={dark}
            categories={categories}
            dishes={dishes}
            onPreset={(next) =>
              applyPatch({ menuStyle: { preset: next, layout: defaultLayoutForPreset(next) } })
            }
            onLayout={(next) => applyPatch({ menuStyle: { layout: next } })}
            onSort={(next) => applyPatch({ menuStyle: { itemSort: next } })}
            onAccent={(hex) => applyPatch({ accent: hex })}
            onDark={(isDark) =>
              applyPatch({ menuStyle: { colorScheme: isDark ? 'dark' : 'light' } })
            }
            onFont={(next) => applyPatch({ font: next })}
            onBrandPreview={setBrandPreview}
            onReorderDishes={onReorderDishes}
          />
        </View>
      ) : (
        <View style={styles.dockSlot}>
          <MenuStudioDock
            expanded={false}
            activeTool={activeTool}
            accent={accent}
            onToggleExpand={onToggleCustomize}
            onPickTool={onPickTool}
            onSections={onSections}
            onPrintMenu={onPrintMenu}
          />
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flexDirection: 'row', alignItems: 'flex-start', gap: tokens.space[4] },
  phoneCol: { width: 364, gap: tokens.space[2] + 2 },
  previewBar: { flexDirection: 'row', alignItems: 'center', gap: tokens.space[2] },
  channelSlot: { flex: 1, minWidth: 0 },
  customizeBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    height: 36,
    paddingHorizontal: 12,
    borderRadius: tokens.owner.controls.radius,
    borderWidth: 1,
  },
  customizeText: { fontSize: 13, fontWeight: '600' },
  dockSlot: { paddingTop: 46 },
  expandedCard: {
    flex: 1,
    minWidth: 0,
    minHeight: 736,
    flexDirection: 'row',
    borderRadius: 14,
    borderCurve: 'continuous',
    borderWidth: 1,
    overflow: 'hidden',
    boxShadow: '0 6px 24px rgba(17, 17, 17, 0.06)',
  },
  fill: { flex: 1 },
  scrollContent: { flexGrow: 1 },
});
