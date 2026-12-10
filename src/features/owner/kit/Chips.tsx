import { StyleSheet, View } from 'react-native';
import { hapticSelection } from '@/lib/haptics';
import { tokens } from '@/theme/tokens';
import { Chip } from '@/ui/Chip';
import { useOwnerLayout } from '../chrome/layout';

/**
 * Wrapping chips for picking one (`single`) or many. Built on the shared `<Chip>` class so every
 * selection chip inherits theme colours, sharp owner corners, fonts and dark mode automatically.
 * No ticks (Clarke, 9 Dec 2026: the highlight is enough).
 */
export function Chips<T extends string | number>({
  options,
  selected,
  onChange,
  label,
  single,
  filled,
}: {
  options: readonly { id: T; label: string }[];
  selected: readonly T[];
  onChange: (next: T[]) => void;
  /** What is being picked, read by screen readers. */
  label: string;
  single?: boolean;
  /** Canvas cuisine chips: a picked chip is solid in the brand colour, with no tick. */
  filled?: boolean;
}) {
  // Phones: the same slim 34 px chip as the filter rows (FilterChips), with a 14 px label.
  const { wide } = useOwnerLayout();
  const size = !wide ? 'sm' : filled ? 'lg' : 'md';
  return (
    <View
      accessibilityRole={single ? 'radiogroup' : undefined}
      accessibilityLabel={label}
      style={styles.wrap}
    >
      {options.map((option) => {
        const on = selected.includes(option.id);
        return (
          <View key={String(option.id)} style={!wide && styles.slimTarget}>
            <Chip
              label={option.label}
              variant={filled ? 'accent' : 'select'}
              size={size}
              selected={on}
              accessibilityRole={single ? 'radio' : 'checkbox'}
              aria-checked={on}
              accessibilityLabel={option.label}
              hitSlop={wide ? undefined : { top: 5, bottom: 5 }}
              onPress={() => {
                void hapticSelection();
                if (single) onChange([option.id]);
                else
                  onChange(
                    on ? selected.filter((id) => id !== option.id) : [...selected, option.id],
                  );
              }}
            />
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: tokens.space[2] },
  slimTarget: { minHeight: tokens.touchTarget, justifyContent: 'center' },
});
