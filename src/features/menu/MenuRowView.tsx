import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import type { MenuItem } from '@/lib/api/types';
import type { Measurable } from './headingPositions';
import { tokens } from '@/theme/tokens';
import { Text } from '@/ui/Text';
import { useTheme } from '@/ui/theme';
import { DishCard } from './DishCard';
import { DishCleanRow } from './DishCleanRow';
import { DishTemplateCard } from './DishTemplateCard';
import type { DishLook } from './menuPreset';
import type { MenuRow } from './menuRows';
import { useStoreLayout } from './storeLayout';

/**
 * One row of the guest menu: a section heading, a single dish row (mobile 1-col), or a grid row
 * of dish cards/rows (Photo Grid 2-5 cols, or Clean List / Classic Sheet / Signature Card 2 cols
 * on desktop web).
 */
export function MenuRowView({
  row,
  store,
  look = 'plate',
  columns,
  currency,
  onOpen,
  addFor,
  backFor,
  onHeadingY,
  onHeadingNode,
  style,
}: {
  /** The heading itself, so the menu can measure it again when the content above it grows. */
  onHeadingNode?: (sectionId: string, node: Measurable | null) => void;
  row: MenuRow<MenuItem>;
  store: boolean;
  look?: DishLook;
  columns: number;
  currency: string;
  onOpen: (id: string) => void;
  /** Null when the dish can't be added straight from the menu. */
  addFor: (item: MenuItem) => (() => void) | null;
  backFor: (item: MenuItem) => string | null;
  /** Where a section heading sits, so the bar can jump to it and follow it. */
  onHeadingY: (sectionId: string, y: number) => void;
  /** Container width / surface style matching the menu panel. */
  style?: StyleProp<ViewStyle>;
}) {
  const theme = useTheme();
  const { heading } = useStoreLayout();

  if (row.type === 'heading') {
    const titleColor = look === 'clean_list' ? theme.text : theme.ink;
    return (
      <Text
        variant={store ? 'display-m' : 'title'}
        accessibilityRole="header"
        style={[
          styles.heading,
          store && [styles.storeHeading, heading],
          { color: titleColor },
          style,
        ]}
        ref={(node) => onHeadingNode?.(row.key.slice(2), node)}
        onLayout={(event) => onHeadingY(row.key.slice(2), event.nativeEvent.layout.y)}
      >
        {row.title}
      </Text>
    );
  }

  const renderDish = (item: MenuItem) => {
    const props = {
      item,
      currency,
      onOpen: () => onOpen(item.id),
      onAdd: addFor(item),
      back: backFor(item),
    };
    if (look === 'clean_list') return <DishCleanRow key={item.id} {...props} />;
    if (look === 'elevated_card') return <DishTemplateCard key={item.id} {...props} />;
    return <DishCard key={item.id} {...props} />;
  };

  if (row.type === 'dish') {
    return (
      <View style={[styles.pad, store && styles.storeSingle, style]}>{renderDish(row.item)}</View>
    );
  }

  return (
    <View style={[styles.pad, styles.gridRow, store && styles.storeRow, style]}>
      {row.items.map(renderDish)}
      {/* Keep the last row's cards the same width as the rows above. */}
      {Array.from({ length: columns - row.items.length }, (_, i) => (
        <View key={`gap-${i}`} style={styles.filler} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  pad: { paddingHorizontal: tokens.grid.mobile.margin, marginBottom: tokens.space[3] },
  heading: {
    paddingHorizontal: tokens.grid.mobile.margin,
    paddingTop: tokens.space[2],
    marginBottom: tokens.space[3],
  },
  storeHeading: { paddingTop: tokens.space[5], marginBottom: 0, paddingBottom: tokens.space[3] },
  storeSingle: {
    marginBottom: 0,
    paddingBottom: tokens.space[3],
    paddingHorizontal: tokens.grid.mobile.margin,
  },
  gridRow: { flexDirection: 'row', gap: tokens.space[3] },
  storeRow: {
    gap: tokens.space[3] + 2,
    marginBottom: 0,
    paddingBottom: tokens.space[4],
    paddingHorizontal: tokens.grid.mobile.margin,
  },
  filler: { flex: 1 },
});
