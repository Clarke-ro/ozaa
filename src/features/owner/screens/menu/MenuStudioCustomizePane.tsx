import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import Check from 'lucide-react-native/icons/check';
import LayoutGrid from 'lucide-react-native/icons/layout-grid';
import List from 'lucide-react-native/icons/list';
import Moon from 'lucide-react-native/icons/moon';
import Sun from 'lucide-react-native/icons/sun';
import type { MenuCategory, MenuDesignPreset, MenuItem, VenueSettings } from '@/lib/api/types';
import type { FullMenuStyle } from '@/lib/menuStyle';
import { MENU_PRESETS, type MenuCardLayout } from '@/features/menu';
import { VENUE_SWATCHES } from '@/theme/palette';
import { tokens } from '@/theme/tokens';
import { FilterChips } from '@/ui/FilterChips';
import { Text } from '@/ui/Text';
import { themeFromAccent, useTheme, type FontPair } from '@/ui/theme';
import { DragList } from '../../kit/DragList';
import { buttonLook } from '../branding/look';
import { PresetSketch, TEMPLATE_STAGE } from '../branding/PresetSketch';
import { MenuStudioBrandPane, type BrandPreviewPatch } from './MenuStudioBrandPane';
import type { StudioTool } from './menuStudioLayout';

const FONTS: readonly FontPair[] = ['cravins', 'serif', 'bold'];
const SORTS: readonly FullMenuStyle['itemSort'][] = [
  'manual',
  'popular_first',
  'name',
  'price_low',
  'price_high',
];

/**
 * Full-view customization workspace rendered beside the live iPhone preview when the right-hand
 * Customize dock expands (collapsing the dish grid): Templates (2x2), Layout & dish order, Colors
 * & theme, Fonts, Brand (photos, words & home order), and inline live Reorder dishes.
 */
export function MenuStudioCustomizePane({
  tool,
  venue,
  preset,
  layout,
  itemSort,
  accent,
  font,
  dark,
  categories,
  dishes,
  onPreset,
  onLayout,
  onSort,
  onAccent,
  onDark,
  onFont,
  onBrandPreview,
  onReorderDishes,
}: {
  tool: StudioTool;
  venue: VenueSettings;
  preset: MenuDesignPreset;
  layout: MenuCardLayout;
  itemSort: FullMenuStyle['itemSort'];
  accent: string;
  font: FontPair;
  dark: boolean;
  categories: readonly MenuCategory[];
  dishes: readonly MenuItem[];
  onPreset: (preset: MenuDesignPreset) => void;
  onLayout: (layout: MenuCardLayout) => void;
  onSort: (sort: FullMenuStyle['itemSort']) => void;
  onAccent: (hex: string) => void;
  onDark: (dark: boolean) => void;
  onFont: (font: FontPair) => void;
  onBrandPreview: (patch: BrandPreviewPatch | null) => void;
  onReorderDishes: (sectionDishes: MenuItem[], orderedIds: string[]) => void;
}) {
  const { t } = useTranslation();
  const theme = useTheme();
  const [pickedSection, setPickedSection] = useState(categories[0]?.id ?? '');
  const activeSection = categories.some((c) => c.id === pickedSection)
    ? pickedSection
    : (categories[0]?.id ?? '');
  const sectionDishes = dishes.filter((d) => d.categoryId === activeSection);

  const headingKey = tool === 'reorder' ? 'ownerMenu.grid.reorder' : `ownerMenu.studioBar.${tool}`;

  return (
    <View style={styles.pane} testID={`menu-studio-pane-${tool}`}>
      <Text variant="title" style={{ color: theme.text }}>
        {t(headingKey)}
      </Text>

      {tool === 'template' ? (
        <View style={styles.presetGrid}>
          {MENU_PRESETS.map((id) => {
            const active = id === preset;
            const stage = TEMPLATE_STAGE[id];
            return (
              <Pressable
                key={id}
                accessibilityRole="radio"
                accessibilityState={{ checked: active }}
                aria-checked={active}
                onPress={() => onPreset(id)}
                style={[
                  styles.presetCard,
                  {
                    borderColor: active ? theme.text : theme.line,
                    backgroundColor: theme.surface,
                  },
                  active && styles.activeBorder,
                ]}
              >
                <View style={[styles.presetStage, { backgroundColor: stage.backdrop }]}>
                  <PresetSketch preset={id} compact />
                </View>
                <View style={styles.presetFoot}>
                  <Text variant="body-strong" numberOfLines={1} style={styles.footTitle}>
                    {t(`ownerBranding.design.${id}`)}
                  </Text>
                  {active ? <Check size={15} color={theme.text} strokeWidth={2.6} /> : null}
                </View>
              </Pressable>
            );
          })}
        </View>
      ) : null}

      {tool === 'layout' ? (
        <View style={styles.sectionStack}>
          <View style={styles.pairRow}>
            {(
              [
                { id: 'list', label: t('ownerMenu.studioBar.layoutList'), icon: List },
                { id: 'grid', label: t('ownerMenu.studioBar.layoutGrid'), icon: LayoutGrid },
              ] as const
            ).map(({ id, label, icon: Icon }) => {
              const active = layout === id;
              return (
                <Pressable
                  key={id}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: active }}
                  aria-checked={active}
                  onPress={() => onLayout(id)}
                  style={[
                    styles.choiceCard,
                    {
                      borderColor: active ? theme.text : theme.line,
                      backgroundColor: active ? theme.wash : theme.surface,
                    },
                  ]}
                >
                  <Icon size={20} color={theme.text} strokeWidth={2} />
                  <Text variant="body-strong" style={{ color: theme.text }}>
                    {label}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <View style={styles.group}>
            <Text variant="caption" style={[styles.groupLabel, { color: theme.muted }]}>
              {t('ownerBranding.dishOrder')}
            </Text>
            <View style={styles.sortList}>
              {SORTS.map((id) => {
                const active = itemSort === id;
                return (
                  <Pressable
                    key={id}
                    accessibilityRole="radio"
                    accessibilityState={{ checked: active }}
                    aria-checked={active}
                    onPress={() => onSort(id)}
                    style={[
                      styles.sortRow,
                      {
                        borderColor: active ? theme.text : theme.line,
                        backgroundColor: active ? theme.wash : theme.surface,
                      },
                    ]}
                  >
                    <Text variant="body" style={{ color: theme.text }}>
                      {t(`ownerBranding.menuStyle.sorts.${id}`)}
                    </Text>
                    {active ? <Check size={15} color={theme.text} strokeWidth={2.5} /> : null}
                  </Pressable>
                );
              })}
            </View>
          </View>
        </View>
      ) : null}

      {tool === 'color' ? (
        <View style={styles.sectionStack}>
          <View style={styles.swatches}>
            {VENUE_SWATCHES.map((s) => {
              const active = s.hex.toUpperCase() === accent.toUpperCase();
              return (
                <Pressable
                  key={s.hex}
                  accessibilityRole="radio"
                  accessibilityLabel={t(`ownerBranding.swatch.${s.id}`)}
                  accessibilityState={{ checked: active }}
                  aria-checked={active}
                  onPress={() => onAccent(s.hex)}
                  style={[
                    styles.swatch,
                    { backgroundColor: s.hex },
                    active && {
                      borderWidth: 2,
                      borderColor: theme.text,
                      boxShadow: `inset 0 0 0 2.5px ${theme.surface}`,
                    },
                  ]}
                >
                  {active ? (
                    <Check size={16} color={buttonLook(s.hex, 'auto').ink} strokeWidth={3} />
                  ) : null}
                </Pressable>
              );
            })}
          </View>

          <View style={styles.pairRow}>
            {(
              [
                { id: false, label: t('ownerMenu.studioBar.modeLight'), icon: Sun },
                { id: true, label: t('ownerMenu.studioBar.modeDark'), icon: Moon },
              ] as const
            ).map(({ id, label, icon: Icon }) => {
              const active = dark === id;
              return (
                <Pressable
                  key={String(id)}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: active }}
                  aria-checked={active}
                  onPress={() => onDark(id)}
                  style={[
                    styles.choiceCard,
                    {
                      borderColor: active ? theme.text : theme.line,
                      backgroundColor: active ? theme.wash : theme.surface,
                    },
                  ]}
                >
                  <Icon size={17} color={theme.text} strokeWidth={2} />
                  <Text variant="body-strong" style={{ color: theme.text }}>
                    {label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>
      ) : null}

      {tool === 'font' ? (
        <View style={styles.sortList}>
          {FONTS.map((id) => {
            const active = font === id;
            const displayFont = themeFromAccent(null, id, 'light').displayFont;
            return (
              <Pressable
                key={id}
                accessibilityRole="radio"
                accessibilityState={{ checked: active }}
                aria-checked={active}
                onPress={() => onFont(id)}
                style={[
                  styles.fontCard,
                  {
                    borderColor: active ? theme.text : theme.line,
                    backgroundColor: active ? theme.wash : theme.surface,
                  },
                ]}
              >
                <Text style={[styles.fontSample, { color: theme.text, fontFamily: displayFont }]}>
                  Aa
                </Text>
                <Text variant="body-strong" style={[styles.fontName, { color: theme.text }]}>
                  {t(`ownerBranding.fonts.${id}`)}
                </Text>
                {active ? <Check size={16} color={theme.text} strokeWidth={2.5} /> : null}
              </Pressable>
            );
          })}
        </View>
      ) : null}

      {tool === 'brand' ? (
        <MenuStudioBrandPane venue={venue} onPreviewChange={onBrandPreview} />
      ) : null}

      {tool === 'reorder' ? (
        <View style={styles.sectionStack}>
          <FilterChips<string>
            label={t('ownerMenu.sections')}
            value={activeSection}
            onChange={setPickedSection}
            items={categories.map((c) => ({ id: c.id, label: c.name.en }))}
          />
          <DragList
            key={activeSection}
            items={sectionDishes.map((dish) => ({ key: dish.id, label: dish.name.en }))}
            onOrder={(ids) => onReorderDishes(sectionDishes, ids)}
          />
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  pane: { flex: 1, minWidth: 0, padding: tokens.space[5], gap: tokens.space[4] },
  presetGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: tokens.space[3] },
  presetCard: {
    flexBasis: '46%',
    flexGrow: 1,
    borderWidth: 1,
    borderRadius: 12,
    overflow: 'hidden',
  },
  activeBorder: { borderWidth: 1.5 },
  presetStage: { paddingVertical: 14, alignItems: 'center', justifyContent: 'center' },
  presetFoot: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  footTitle: { fontSize: 13.5 },
  sectionStack: { gap: tokens.space[4] },
  pairRow: { flexDirection: 'row', gap: tokens.space[3] },
  choiceCard: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 14,
    borderRadius: 10,
    borderWidth: 1,
  },
  group: { gap: tokens.space[2] },
  groupLabel: { fontWeight: '600' },
  sortList: { gap: tokens.space[2] },
  sortRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 10,
    borderWidth: 1,
  },
  swatches: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  swatch: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  fontCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: tokens.space[3],
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: 10,
    borderWidth: 1,
  },
  fontSample: { fontSize: 22, lineHeight: 26, width: 36, textAlign: 'center' },
  fontName: { flex: 1 },
});
