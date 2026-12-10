import { ScrollView, StyleSheet, useWindowDimensions } from 'react-native';
import type { StatusTone } from '@/theme/palette';
import { tokens } from '@/theme/tokens';
import { Chip } from './Chip';
import { useTheme } from './theme';

export type FilterChip<T extends string> = {
  id: T;
  label: string;
  /** Shown inside the chip, e.g. how many orders are in that stage. */
  count?: number;
  /** Colours the count circle by stage, e.g. Floor's "Needs you" in red (owner app only). */
  tone?: StatusTone;
};

/**
 * The one filter-chip row for the whole app (guest menu, owner Manage Tables, Reviews, Promos,
 * Split bill). Every chip renders through the shared `<Chip>` class so colours, corners, counts
 * and dark mode stay identical everywhere.
 *
 * Owner app on a phone (Clarke, 2026-11-14): slim 34 px chip with inline count so more chips fit
 * before scrolling. Wide owner screens use the Manage Tables 40 px chip with circular counts.
 */
export function FilterChips<T extends string>({
  items,
  value,
  onChange,
  label,
  gutter = 0,
}: {
  items: readonly FilterChip<T>[];
  value: T;
  onChange: (id: T) => void;
  /** What the chips choose, read by screen readers. */
  label?: string;
  /** Side padding inside the scroll, so the first chip lines up with the page edge. */
  gutter?: number;
}) {
  const theme = useTheme();
  const { width } = useWindowDimensions();
  // The owner app's phone chips; ui/ can't import the owner layout hook, so it reads the token.
  const owner = Boolean(theme.pill);
  const slim = owner && width < tokens.owner.wideFrom;
  const size = owner && !slim ? 'md' : 'sm';

  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      accessibilityRole="tablist"
      accessibilityLabel={label}
      contentContainerStyle={[styles.row, { paddingHorizontal: gutter }]}
    >
      {items.map((item) => {
        const on = item.id === value;
        return (
          <Chip
            key={item.id}
            label={item.label}
            variant="filter"
            size={size}
            selected={on}
            count={item.count}
            countInline={slim}
            countTone={item.tone}
            accessibilityRole="tab"
            aria-selected={on}
            accessibilityLabel={item.count == null ? item.label : `${item.label}, ${item.count}`}
            hitSlop={{ top: size === 'md' ? 2 : 5, bottom: size === 'md' ? 2 : 5 }}
            onPress={() => onChange(item.id)}
          />
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  row: { gap: tokens.space[2], paddingVertical: 5, alignItems: 'center' },
});
