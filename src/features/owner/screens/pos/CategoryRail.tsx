import { useRef, useState, type ReactNode } from 'react';
import { ScrollView, StyleSheet, View, type ScrollViewInstance } from 'react-native';
import { useTranslation } from 'react-i18next';
import {
  ChevronLeft,
  ChevronRight,
  GlassWater,
  LayoutGrid,
  SlidersHorizontal,
  UtensilsCrossed,
} from 'lucide-react-native';
import type { Image } from '@/lib/api/types';
import { tokens } from '@/theme/tokens';
import { PressableScale } from '@/ui/PressableScale';
import { Text } from '@/ui/Text';
import { useTheme } from '@/ui/theme';
import { VenueImage } from '@/ui/VenueImage';
import { useOwnerLayout } from '../../chrome/layout';

export type RailCategory = {
  id: string;
  label: string;
  count: number;
  photo: Image | null;
  /** Picks the icon when there is no photo. */
  kind: 'all' | 'food' | 'drinks';
};

const CARD = 84;
// An arrow moves the row by about three cards.
const STEP = (CARD + tokens.space[3]) * 3;

/**
 * The register's categories (Clarke's inspiration, 8 Dec 2026): "Categories" with Filter and ‹ ›
 * on the right, then a row of rounded pictures with the name under each. The picked one is
 * ringed in black (orange stays for Charge, brand.md). Phones swipe the row instead of arrows.
 */
export function CategoryRail({
  items,
  value,
  onChange,
  filterCount,
  onFilter,
}: {
  items: readonly RailCategory[];
  value: string;
  onChange: (id: string) => void;
  /** How many filters are on, shown on the Filter button. */
  filterCount: number;
  onFilter: () => void;
}) {
  const theme = useTheme();
  const { t } = useTranslation();
  const { wide } = useOwnerLayout();
  const scroller = useRef<ScrollViewInstance>(null);
  const [x, setX] = useState(0);
  const [room, setRoom] = useState({ view: 0, content: 0 });
  const atStart = x <= 0;
  const atEnd = x + room.view >= room.content - 1;
  const move = (by: number) => {
    const next = Math.max(0, Math.min(x + by, room.content - room.view));
    scroller.current?.scrollTo({ x: next, animated: true });
  };

  return (
    <View style={styles.wrap}>
      <View style={styles.head}>
        <Text variant="body-strong" accessibilityRole="header" style={styles.title}>
          {t('ownerPos.categories')}
        </Text>
        <PressableScale
          accessibilityRole="button"
          accessibilityLabel={
            filterCount > 0 ? t('ownerPos.filterOn', { count: filterCount }) : t('ownerPos.filter')
          }
          onPress={onFilter}
          style={[
            styles.filter,
            {
              borderColor: filterCount > 0 ? theme.text : theme.line,
              backgroundColor: theme.surface,
            },
          ]}
        >
          <SlidersHorizontal size={16} color={theme.text} />
          <Text variant="caption" style={styles.filterText}>
            {t('ownerPos.filter')}
          </Text>
          {filterCount > 0 ? (
            <View style={[styles.count, { backgroundColor: theme.text }]}>
              <Text style={[styles.countText, { color: theme.surface }]}>{filterCount}</Text>
            </View>
          ) : null}
        </PressableScale>
        {/* Arrows only when the cards run past the edge. */}
        {wide && room.content > room.view + 1 ? (
          <>
            <Arrow label={t('ownerPos.previous')} off={atStart} onPress={() => move(-STEP)}>
              <ChevronLeft size={18} color={atStart ? theme.meta : theme.text} />
            </Arrow>
            <Arrow label={t('ownerPos.next')} off={atEnd} onPress={() => move(STEP)}>
              <ChevronRight size={18} color={atEnd ? theme.meta : theme.text} />
            </Arrow>
          </>
        ) : null}
      </View>
      <ScrollView
        ref={scroller}
        horizontal
        showsHorizontalScrollIndicator={false}
        accessibilityRole="radiogroup"
        accessibilityLabel={t('ownerPos.sections')}
        contentContainerStyle={styles.row}
        scrollEventThrottle={32}
        onScroll={(e) => setX(e.nativeEvent.contentOffset.x)}
        onLayout={(e) => {
          const view = e.nativeEvent.layout.width;
          setRoom((r) => ({ ...r, view }));
        }}
        onContentSizeChange={(content) => setRoom((r) => ({ ...r, content }))}
      >
        {items.map((item) => (
          <CategoryCard
            key={item.id}
            item={item}
            on={item.id === value}
            onPress={() => onChange(item.id)}
          />
        ))}
      </ScrollView>
    </View>
  );
}

function CategoryCard({
  item,
  on,
  onPress,
}: {
  item: RailCategory;
  on: boolean;
  onPress: () => void;
}) {
  const theme = useTheme();
  const { t } = useTranslation();
  const Icon =
    item.kind === 'all' ? LayoutGrid : item.kind === 'drinks' ? GlassWater : UtensilsCrossed;
  return (
    <PressableScale
      accessibilityRole="radio"
      aria-checked={on}
      accessibilityLabel={t('ownerPos.categoryLabel', { name: item.label, count: item.count })}
      onPress={onPress}
      style={styles.card}
    >
      <View
        style={[
          styles.picture,
          // The picked one gets a black ring (orange stays for Charge); others a hairline.
          { backgroundColor: theme.wash, borderColor: on ? theme.text : theme.line },
          on && styles.pictureOn,
        ]}
      >
        {item.photo ? (
          <VenueImage url={item.photo.url} alt="" style={StyleSheet.absoluteFill} />
        ) : (
          <Icon size={24} color={theme.muted} />
        )}
      </View>
      <Text
        variant="caption"
        numberOfLines={1}
        style={[styles.name, { color: theme.text }, on && styles.nameOn]}
      >
        {item.label}
      </Text>
    </PressableScale>
  );
}

function Arrow({
  label,
  off,
  onPress,
  children,
}: {
  label: string;
  off: boolean;
  onPress: () => void;
  children: ReactNode;
}) {
  const theme = useTheme();
  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityLabel={label}
      disabled={off}
      onPress={onPress}
      style={[styles.arrow, { borderColor: theme.line, backgroundColor: theme.surface }]}
    >
      {children}
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: tokens.space[3] },
  head: { flexDirection: 'row', alignItems: 'center', gap: tokens.space[2] },
  title: { flex: 1, fontSize: 18, lineHeight: 24 },
  filter: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: tokens.space[1] + 2,
    height: 36,
    paddingHorizontal: tokens.space[3],
    borderWidth: 1,
    borderRadius: tokens.owner.controls.radius,
  },
  filterText: { fontWeight: '600' },
  count: {
    minWidth: 20,
    height: 20,
    borderRadius: 10,
    paddingHorizontal: 5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  countText: { fontSize: 12, lineHeight: 14, fontWeight: '700' },
  arrow: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderRadius: tokens.owner.controls.radius,
  },
  row: { gap: tokens.space[3], paddingVertical: 2 },
  // No card round each one: a rounded picture with the name under it (Clarke, 8 Dec 2026).
  card: { width: CARD, alignItems: 'center', gap: tokens.space[2] },
  picture: {
    width: 72,
    height: 72,
    borderRadius: tokens.radius.lg,
    borderCurve: 'continuous',
    borderWidth: 1,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  pictureOn: { borderWidth: 2 },
  name: { textAlign: 'center', alignSelf: 'stretch' },
  nameOn: { fontWeight: '600' },
});
