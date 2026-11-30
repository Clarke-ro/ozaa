import { Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { tokens } from '@/theme/tokens';
import { Text } from '@/ui/Text';
import { useTheme } from '@/ui/theme';
import type { OrderMode } from './orderMode';

/**
 * Pickup or Delivery as a two-part switch: the chosen part is white on a grey track. Used at the
 * top of the online page (compact) and in checkout (with a line under each part).
 */
export function ModeSwitch({
  value,
  onChange,
  sub,
  compact = false,
}: {
  value: OrderMode;
  onChange: (mode: OrderMode) => void;
  /** A small line under a part, e.g. "Pickup in 20 min". */
  sub?: (mode: OrderMode) => string | null;
  compact?: boolean;
}) {
  const theme = useTheme();
  const { t } = useTranslation();
  return (
    <View
      accessibilityRole="radiogroup"
      accessibilityLabel={t('linkOrder.how')}
      style={[styles.track, compact && styles.trackCompact, { backgroundColor: theme.track }]}
    >
      {(['pickup', 'delivery'] as const).map((mode) => {
        const on = value === mode;
        const line = sub?.(mode) ?? null;
        return (
          <Pressable
            key={mode}
            accessibilityRole="radio"
            accessibilityState={{ checked: on }}
            aria-checked={on}
            onPress={() => onChange(mode)}
            style={[
              styles.segment,
              compact && styles.segmentCompact,
              on && [styles.segmentOn, { backgroundColor: theme.white }],
            ]}
          >
            <Text variant="body-strong" style={{ color: on ? theme.text : theme.muted }}>
              {t(`linkOrder.${mode}`)}
            </Text>
            {line ? (
              <Text variant="caption" style={[styles.sub, { color: theme.muted }]}>
                {line}
              </Text>
            ) : null}
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  track: { flexDirection: 'row', padding: 4, borderRadius: tokens.radius.md, gap: 4 },
  trackCompact: { borderRadius: tokens.radius.full },
  segment: {
    flex: 1,
    minHeight: 56,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  segmentCompact: { minHeight: 36, borderRadius: tokens.radius.full, paddingHorizontal: 16 },
  segmentOn: { boxShadow: '0 1px 3px rgba(17, 17, 17, 0.12)' },
  sub: { fontSize: 12, lineHeight: 16 },
});
