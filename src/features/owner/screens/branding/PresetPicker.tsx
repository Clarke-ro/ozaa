import { Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import Check from 'lucide-react-native/icons/check';
import type { MenuDesignPreset } from '@/lib/api/types';
import { MENU_PRESETS } from '@/features/menu';
import { tokens } from '@/theme/tokens';
import { Text } from '@/ui/Text';
import { useTheme } from '@/ui/theme';
import { PresetSketch, TEMPLATE_STAGE } from './PresetSketch';

/**
 * 2x2 visual template gallery for choosing the venue's guest menu layout
 * (Photo Grid, Clean List, Classic Sheet, Signature Card). Every template is included
 * with no paywall lock and applies across both Website Menu and Table Menu.
 */
export function PresetPicker({
  value,
  onChange,
  compact = false,
}: {
  value: MenuDesignPreset;
  onChange: (preset: MenuDesignPreset) => void;
  /** Shorter mini-phone cards when shown inside the Print PDF modal sheet. */
  compact?: boolean;
}) {
  const theme = useTheme();
  const { t } = useTranslation();

  return (
    <View style={styles.wrap}>
      <View
        style={styles.grid}
        accessibilityRole="radiogroup"
        accessibilityLabel={t('ownerBranding.design.title')}
      >
        {MENU_PRESETS.map((id) => {
          const on = id === value;
          const stage = TEMPLATE_STAGE[id];
          const badge =
            id === 'studio_plate'
              ? t('ownerBranding.design.defaultBadge')
              : t('ownerBranding.design.includedBadge');
          return (
            <Pressable
              key={id}
              accessibilityRole="radio"
              accessibilityState={{ checked: on }}
              aria-checked={on}
              accessibilityLabel={t(`ownerBranding.design.${id}`)}
              onPress={() => onChange(id)}
              style={({ pressed }) => [
                styles.card,
                compact && styles.cardCompact,
                {
                  borderColor: on ? theme.text : theme.line,
                  backgroundColor: pressed ? theme.wash : theme.surface,
                },
                on && styles.cardOn,
              ]}
            >
              <View
                style={[
                  styles.stage,
                  compact && styles.stageCompact,
                  { backgroundColor: stage.backdrop },
                ]}
              >
                <PresetSketch preset={id} compact={compact} />
                {on ? (
                  <View style={[StyleSheet.absoluteFill, styles.checkOverlay]} pointerEvents="none">
                    <View style={styles.checkCircle}>
                      <Check size={20} color="#111111" strokeWidth={2.8} />
                    </View>
                  </View>
                ) : null}
              </View>

              <View style={[styles.footer, compact && styles.footerCompact]}>
                <View style={styles.titleBlock}>
                  <View style={styles.nameRow}>
                    <Text variant="body-strong" numberOfLines={1} style={{ color: theme.text }}>
                      {t(`ownerBranding.design.${id}`)}
                    </Text>
                    <View
                      style={[styles.tag, { backgroundColor: theme.wash, borderColor: theme.line }]}
                    >
                      <Text variant="caption" style={[styles.tagText, { color: theme.muted }]}>
                        {badge}
                      </Text>
                    </View>
                  </View>
                  {!compact ? (
                    <Text
                      variant="caption"
                      numberOfLines={2}
                      style={[styles.hint, { color: theme.muted }]}
                    >
                      {t(`ownerBranding.design.hints.${id}`)}
                    </Text>
                  ) : null}
                </View>

                <View
                  style={[
                    styles.statusPill,
                    {
                      backgroundColor: on ? theme.text : theme.wash,
                      borderColor: on ? theme.text : theme.line,
                    },
                  ]}
                >
                  <Text
                    variant="caption"
                    style={{
                      color: on ? theme.surface : theme.text,
                      fontFamily: theme.fonts.strong,
                      fontSize: 11,
                    }}
                  >
                    {on ? t('ownerBranding.design.selected') : t('ownerBranding.design.use')}
                  </Text>
                </View>
              </View>
            </Pressable>
          );
        })}
      </View>
      <Text variant="caption" style={{ color: theme.muted }}>
        {t(`ownerBranding.design.hints.${value}`)}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: tokens.space[2] },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: tokens.space[3] },
  // 2x2 grid on desktop/tablet, stacks cleanly on narrow phones.
  card: {
    flexGrow: 1,
    flexBasis: 215,
    borderWidth: 1,
    borderRadius: 14,
    borderCurve: 'continuous',
    overflow: 'hidden',
  },
  cardCompact: { flexBasis: 190 },
  cardOn: { borderWidth: 2 },
  stage: {
    paddingVertical: tokens.space[4],
    paddingHorizontal: tokens.space[3],
    alignItems: 'center',
    justifyContent: 'center',
  },
  stageCompact: { paddingVertical: tokens.space[3], paddingHorizontal: tokens.space[2] },
  checkOverlay: {
    backgroundColor: 'rgba(0, 0, 0, 0.24)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkCircle: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    boxShadow: '0 4px 12px rgba(0, 0, 0, 0.22)',
  },
  footer: {
    paddingHorizontal: tokens.space[3],
    paddingVertical: tokens.space[3],
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: tokens.space[2],
  },
  footerCompact: { paddingHorizontal: tokens.space[2] + 2, paddingVertical: tokens.space[2] },
  titleBlock: { flex: 1, minWidth: 0, gap: 2 },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' },
  tag: {
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: 5,
    borderWidth: StyleSheet.hairlineWidth,
  },
  tagText: { fontSize: 10, lineHeight: 14 },
  hint: { fontSize: 11.5, lineHeight: 15 },
  statusPill: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
    borderWidth: 1,
    flexShrink: 0,
  },
});
