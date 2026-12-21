import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import type { MenuItem } from '@/lib/api/types';
import type { Measurable } from './headingPositions';
import { tokens } from '@/theme/tokens';
import { Text } from '@/ui/Text';
import { DishCard } from './DishCard';
import { DishFeature } from './DishFeature';
import { DishLine } from './DishLine';
import { DishQuick } from './DishQuick';
import { DishRow } from './DishRow';
import type { DishLook } from './menuPreset';
import type { MenuRow } from './menuRows';
import { useStoreLayout } from './storeLayout';

/**
 * One row of the guest menu: a section heading, a dish in the list, or a row of white dish cards.
 * The online page (`store`) has bigger headings and more space between cards. `look` is how each
 * dish is drawn, from the owner's menu design (menuPreset).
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
  /** The online page's white panel behind the row. */
  style?: StyleProp<ViewStyle>;
}) {
  const { heading } = useStoreLayout();
  if (row.type === 'heading') {
    return (
      <Text
        variant={store ? 'display-m' : 'title'}
        accessibilityRole="header"
        style={[styles.heading, store && [styles.storeHeading, heading], style]}
        ref={(node) => onHeadingNode?.(row.key.slice(2), node)}
        onLayout={(event) => onHeadingY(row.key.slice(2), event.nativeEvent.layout.y)}
      >
        {row.title}
      </Text>
    );
  }
  if (row.type === 'dish') {
    const dish = {
      item: row.item,
      currency,
      onOpen: () => onOpen(row.item.id),
      onAdd: addFor(row.item),
      back: backFor(row.item),
    };
    // Editorial and Quick order rows draw their own hairline, so they sit flush.
    if (look === 'line' || look === 'quick') {
      return (
        <View style={[styles.flush, style]}>
          {look === 'line' ? <DishLine {...dish} /> : <DishQuick {...dish} />}
        </View>
      );
    }
    return (
      <View style={[styles.pad, style]}>
        <DishRow {...dish} />
      </View>
    );
  }
  return (
    <View style={[styles.pad, styles.gridRow, store && styles.storeRow, style]}>
      {row.items.map((item) => {
        const card = {
          item,
          currency,
          onOpen: () => onOpen(item.id),
          onAdd: addFor(item),
          back: backFor(item),
        };
        return look === 'feature' ? (
          <DishFeature key={item.id} {...card} />
        ) : (
          <DishCard key={item.id} {...card} />
        );
      })}
      {/* Keep the last row's cards the same width as the rows above. */}
      {Array.from({ length: columns - row.items.length }, (_, i) => (
        <View key={`gap-${i}`} style={styles.filler} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  pad: { paddingHorizontal: tokens.space[4], marginBottom: tokens.space[3] },
  flush: { paddingHorizontal: tokens.grid.mobile.margin },
  heading: {
    paddingHorizontal: tokens.grid.mobile.margin,
    paddingTop: tokens.space[2],
    marginBottom: tokens.space[3],
  },
  storeHeading: { paddingTop: tokens.space[6], marginBottom: 0, paddingBottom: tokens.space[4] },
  gridRow: { flexDirection: 'row', gap: tokens.space[3] },
  storeRow: {
    gap: tokens.space[4],
    marginBottom: 0,
    paddingBottom: tokens.space[5],
    paddingHorizontal: tokens.grid.mobile.margin,
  },
  filler: { flex: 1 },
});
