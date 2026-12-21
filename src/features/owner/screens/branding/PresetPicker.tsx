import { Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import type { MenuDesignPreset } from '@/lib/api/types';
import { tokens } from '@/theme/tokens';
import { Text } from '@/ui/Text';
import { useTheme } from '@/ui/theme';
import { PresetSketch } from './PresetSketch';

const PRESETS: MenuDesignPreset[] = ['studio_plate', 'editorial', 'showcase', 'quick_order'];

/** Four tiles, one per menu design. The picked one has a dark border; its hint shows below. */
export function PresetPicker({
  value,
  onChange,
}: {
  value: MenuDesignPreset;
  onChange: (preset: MenuDesignPreset) => void;
}) {
  const theme = useTheme();
  const { t } = useTranslation();
  return (
    <View style={styles.wrap}>
      <View style={styles.grid} accessibilityRole="radiogroup">
        {PRESETS.map((id) => {
          const on = id === value;
          return (
            <Pressable
              key={id}
              accessibilityRole="radio"
              accessibilityState={{ checked: on }}
              aria-checked={on}
              accessibilityLabel={t(`ownerBranding.design.${id}`)}
              onPress={() => onChange(id)}
              style={({ pressed }) => [
                styles.tile,
                {
                  borderColor: on ? theme.text : theme.line,
                  backgroundColor: pressed ? theme.wash : theme.white,
                },
                on && styles.tileOn,
              ]}
            >
              <View style={[styles.sketch, { backgroundColor: theme.wash }]}>
                <PresetSketch preset={id} />
              </View>
              <Text variant="body-strong" numberOfLines={1}>
                {t(`ownerBranding.design.${id}`)}
              </Text>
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
  // Two tiles a row on phones, four on a wide form.
  tile: {
    flexGrow: 1,
    flexBasis: 112,
    padding: tokens.space[2],
    gap: tokens.space[2],
    borderWidth: 1,
    borderRadius: tokens.owner.controls.radius,
  },
  // The border grows by 1 px, so take 1 px of padding back and the tile doesn't jump.
  tileOn: { borderWidth: 2, padding: tokens.space[2] - 1 },
  sketch: { height: 72, borderRadius: 6, padding: tokens.space[2], justifyContent: 'center' },
});
