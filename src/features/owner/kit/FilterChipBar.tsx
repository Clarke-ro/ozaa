import { ScrollView, StyleSheet, View } from 'react-native';
import type { LucideIcon } from 'lucide-react-native';
import { tokens } from '@/theme/tokens';
import { PressableScale } from '@/ui/PressableScale';
import { Text } from '@/ui/Text';
import { useTheme } from '@/ui/theme';

export type FilterChipOption<T extends string> = {
  id: T;
  label: string;
  count?: number;
  icon?: LucideIcon;
};

/**
 * Shared horizontal filter chip bar used across Owner screens (Orders, Customers, Loyalty,
 * Stock, Feedback, Reviews, Promos, Floor, Staff): crisp 8 px corners, solid high-contrast active
 * chip, bordered surface inactive chips, optional Lucide icon and optional count. Defaults to `tab`
 * semantics so screens keep accessible tablists; pass `role="radio"` for radiogroup filters.
 */
export function FilterChipBar<T extends string>({
  label,
  options,
  value,
  onChange,
  role = 'tab',
}: {
  label: string;
  options: readonly FilterChipOption<T>[];
  value: T;
  onChange: (next: T) => void;
  role?: 'tab' | 'radio';
}) {
  const theme = useTheme();
  const isRadio = role === 'radio';

  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.row}
      accessibilityRole={isRadio ? 'radiogroup' : 'tablist'}
      accessibilityLabel={label}
    >
      {options.map((option) => {
        const active = value === option.id;
        const Icon = option.icon;
        const ink = active ? theme.surface : theme.text;
        const countInk = active ? theme.surface : theme.meta;
        const a11yLabel =
          option.count !== undefined ? `${option.label}, ${option.count}` : option.label;
        return (
          <PressableScale
            key={option.id}
            accessibilityRole={role}
            aria-checked={isRadio ? active : undefined}
            aria-selected={!isRadio ? active : undefined}
            accessibilityState={isRadio ? { checked: active } : { selected: active }}
            accessibilityLabel={a11yLabel}
            onPress={() => onChange(option.id)}
            style={({ pressed }) => [
              styles.chip,
              {
                backgroundColor: active ? theme.text : theme.surface,
                borderColor: active ? theme.text : theme.line,
              },
              pressed && !active && { backgroundColor: theme.wash },
            ]}
          >
            {Icon ? <Icon size={14} color={ink} strokeWidth={2} /> : null}
            <View style={styles.textRow}>
              <Text
                style={[
                  styles.label,
                  {
                    color: ink,
                    fontFamily: active ? theme.fonts.strong : theme.fonts.regular,
                  },
                ]}
              >
                {option.label}
              </Text>
              {option.count !== undefined ? (
                <Text
                  style={[
                    styles.count,
                    {
                      color: countInk,
                      fontFamily: theme.fonts.strong,
                      opacity: active ? 0.85 : 1,
                    },
                  ]}
                >
                  {option.count}
                </Text>
              ) : null}
            </View>
          </PressableScale>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: tokens.space[2],
    paddingVertical: 2,
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 36,
    paddingHorizontal: 12,
    borderRadius: tokens.owner.controls.radius,
    borderCurve: 'continuous',
    borderWidth: 1,
  },
  textRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  label: {
    fontSize: 13,
    lineHeight: 18,
  },
  count: {
    fontSize: 12,
    lineHeight: 16,
    fontVariant: ['tabular-nums'],
  },
});
