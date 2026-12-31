import { Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import Check from 'lucide-react-native/icons/check';
import LayoutGrid from 'lucide-react-native/icons/layout-grid';
import List from 'lucide-react-native/icons/list';
import Moon from 'lucide-react-native/icons/moon';
import Sun from 'lucide-react-native/icons/sun';
import type { MenuDesignPreset } from '@/lib/api/types';
import { MENU_PRESETS, type MenuCardLayout } from '@/features/menu';
import { VENUE_SWATCHES } from '@/theme/palette';
import { tokens } from '@/theme/tokens';
import { Text } from '@/ui/Text';
import { themeFromAccent, useTheme, type FontPair } from '@/ui/theme';
import { buttonLook } from '../branding/look';
import { PresetSketch, TEMPLATE_STAGE } from '../branding/PresetSketch';

export type StudioDropdown = 'template' | 'layout' | 'color' | 'font';

const FONTS: readonly FontPair[] = ['cravins', 'serif', 'bold'];

/**
 * Dropdown panels for Cravins's Menu Studio preview toolbar (Template, Layout, Color, Font).
 * Minimal copy, visual previews, and instant selection without leaving the Menu page.
 */
export function MenuStudioPopovers({
  open,
  preset,
  layout,
  accent,
  font,
  dark,
  inline = false,
  onPreset,
  onLayout,
  onAccent,
  onDark,
  onFont,
}: {
  open: StudioDropdown | null;
  preset: MenuDesignPreset;
  layout: MenuCardLayout;
  accent: string;
  font: FontPair;
  dark: boolean;
  /** Compact inline accordion layout inside the side-by-side tools rail. */
  inline?: boolean;
  onPreset: (preset: MenuDesignPreset) => void;
  onLayout: (layout: MenuCardLayout) => void;
  onAccent: (hex: string) => void;
  onDark: (dark: boolean) => void;
  onFont: (font: FontPair) => void;
}) {
  const { t } = useTranslation();
  const theme = useTheme();
  if (!open) return null;

  return (
    <View
      style={[
        inline ? styles.inlineBox : styles.popover,
        { backgroundColor: theme.surface, borderColor: theme.line },
      ]}
    >
      {open === 'template' ? (
        inline ? (
          <View style={styles.inlineList}>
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
                    styles.inlinePresetRow,
                    {
                      borderColor: active ? theme.text : theme.line,
                      backgroundColor: active ? theme.wash : theme.surface,
                    },
                  ]}
                >
                  <View style={[styles.miniStage, { backgroundColor: stage.backdrop }]}>
                    <View style={[styles.miniChip, { backgroundColor: stage.accent }]} />
                  </View>
                  <Text
                    variant="caption"
                    numberOfLines={1}
                    style={[styles.inlineLabel, { color: theme.text }]}
                  >
                    {t(`ownerBranding.design.${id}`)}
                  </Text>
                  {active ? <Check size={13} color={theme.text} strokeWidth={2.6} /> : null}
                </Pressable>
              );
            })}
          </View>
        ) : (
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
                    <Text variant="caption" numberOfLines={1} style={styles.strong}>
                      {t(`ownerBranding.design.${id}`)}
                    </Text>
                    {active ? <Check size={14} color={theme.text} strokeWidth={2.6} /> : null}
                  </View>
                </Pressable>
              );
            })}
          </View>
        )
      ) : null}

      {open === 'layout' ? (
        <View style={styles.layoutRow}>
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
                  inline && styles.choiceCardInline,
                  {
                    borderColor: active ? theme.text : theme.line,
                    backgroundColor: active ? theme.wash : theme.surface,
                  },
                ]}
              >
                <Icon size={inline ? 15 : 18} color={theme.text} strokeWidth={2} />
                <Text
                  variant={inline ? 'caption' : 'body-strong'}
                  style={[inline && styles.strong, { color: theme.text }]}
                >
                  {label}
                </Text>
              </Pressable>
            );
          })}
        </View>
      ) : null}

      {open === 'color' ? (
        <View style={styles.colorStack}>
          <View style={[styles.swatches, inline && styles.swatchesInline]}>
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
                    inline && styles.swatchInline,
                    { backgroundColor: s.hex },
                    active && {
                      borderWidth: 2,
                      borderColor: theme.text,
                      boxShadow: `inset 0 0 0 2px ${theme.surface}`,
                    },
                  ]}
                >
                  {active ? (
                    <Check
                      size={inline ? 12 : 14}
                      color={buttonLook(s.hex, 'auto').ink}
                      strokeWidth={3}
                    />
                  ) : null}
                </Pressable>
              );
            })}
          </View>
          <View style={styles.layoutRow}>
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
                    styles.modePill,
                    {
                      borderColor: active ? theme.text : theme.line,
                      backgroundColor: active ? theme.wash : theme.surface,
                    },
                  ]}
                >
                  <Icon size={13} color={theme.text} strokeWidth={2} />
                  <Text variant="caption" style={styles.strong}>
                    {label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>
      ) : null}

      {open === 'font' ? (
        <View style={inline ? styles.inlineList : styles.layoutRow}>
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
                  inline ? styles.inlineFontRow : styles.fontCard,
                  {
                    borderColor: active ? theme.text : theme.line,
                    backgroundColor: active ? theme.wash : theme.surface,
                  },
                ]}
              >
                <Text
                  style={[
                    inline ? styles.fontSampleInline : styles.fontSample,
                    { color: theme.text, fontFamily: displayFont },
                  ]}
                >
                  Aa
                </Text>
                <Text variant="caption" style={[styles.strong, inline && styles.inlineLabel]}>
                  {t(`ownerBranding.fonts.${id}`)}
                </Text>
                {inline && active ? <Check size={13} color={theme.text} strokeWidth={2.6} /> : null}
              </Pressable>
            );
          })}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  popover: {
    borderWidth: 1,
    borderRadius: 12,
    padding: tokens.space[3],
    boxShadow: '0 8px 24px rgba(17, 17, 17, 0.1)',
  },
  inlineBox: {
    borderWidth: 1,
    borderRadius: 10,
    padding: 8,
  },
  inlineList: { gap: 6 },
  inlinePresetRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 8,
    paddingVertical: 7,
    borderRadius: 8,
    borderWidth: 1,
  },
  miniStage: {
    width: 24,
    height: 24,
    borderRadius: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  miniChip: { width: 10, height: 10, borderRadius: 5, borderWidth: 1.5, borderColor: '#FFFFFF' },
  inlineLabel: { flex: 1, fontWeight: '600' },
  inlineFontRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 8,
    paddingVertical: 7,
    borderRadius: 8,
    borderWidth: 1,
  },
  presetGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: tokens.space[2] },
  presetCard: {
    flexBasis: '48%',
    flexGrow: 1,
    borderWidth: 1,
    borderRadius: 10,
    overflow: 'hidden',
  },
  activeBorder: { borderWidth: 1.5 },
  presetStage: { paddingVertical: 10, alignItems: 'center', justifyContent: 'center' },
  presetFoot: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 8,
    paddingVertical: 6,
  },
  layoutRow: { flexDirection: 'row', gap: tokens.space[2] },
  choiceCard: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 12,
    borderRadius: 10,
    borderWidth: 1,
  },
  choiceCardInline: { paddingVertical: 8, gap: 5, borderRadius: 8 },
  colorStack: { gap: tokens.space[2] + 2 },
  swatches: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  swatchesInline: { gap: 6 },
  swatch: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
  swatchInline: { width: 25, height: 25, borderRadius: 13 },
  modePill: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingVertical: 7,
    borderRadius: 8,
    borderWidth: 1,
  },
  fontCard: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 10,
    gap: 2,
    borderRadius: 10,
    borderWidth: 1,
  },
  fontSample: { fontSize: 20, lineHeight: 24 },
  fontSampleInline: { fontSize: 15, lineHeight: 19, width: 22, textAlign: 'center' },
  strong: { fontWeight: '600' },
});
