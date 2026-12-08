import { useRef, useState, type ReactNode } from 'react';
import { ScrollView, StyleSheet, View, type ScrollViewInstance } from 'react-native';
import { useTranslation } from 'react-i18next';
import {
  Cake,
  ChevronLeft,
  ChevronRight,
  UtensilsCrossed,
  type LucideIcon,
} from 'lucide-react-native';
// Icons only the register uses come from their own files, so they load with this screen and
// not in the icon bundle every guest downloads (e2e/js-budget.spec.ts).
import Coffee from 'lucide-react-native/icons/coffee';
import CupSoda from 'lucide-react-native/icons/cup-soda';
import Drumstick from 'lucide-react-native/icons/drumstick';
import EggFried from 'lucide-react-native/icons/egg-fried';
import Fish from 'lucide-react-native/icons/fish';
import LayoutGrid from 'lucide-react-native/icons/layout-grid';
import Salad from 'lucide-react-native/icons/salad';
import SlidersHorizontal from 'lucide-react-native/icons/sliders-horizontal';
import Soup from 'lucide-react-native/icons/soup';
import { tokens } from '@/theme/tokens';
import { PressableScale } from '@/ui/PressableScale';
import { Text } from '@/ui/Text';
import { useTheme } from '@/ui/theme';
import { useOwnerLayout } from '../../chrome/layout';
import type { CategoryIcon } from '../../pos/categoryIcon';

export type RailCategory = { id: string; label: string; count: number; icon: CategoryIcon };

const ICONS: Record<CategoryIcon, LucideIcon> = {
  all: LayoutGrid,
  food: UtensilsCrossed,
  drink: CupSoda,
  hot: Coffee,
  soup: Soup,
  side: Salad,
  grill: Drumstick,
  fish: Fish,
  dessert: Cake,
  breakfast: EggFried,
};

const ITEM = 84;
// An arrow moves the row by about three categories.
const STEP = (ITEM + tokens.space[3]) * 3;

/**
 * The register's categories (Clarke's inspiration, 8 Dec 2026). A small grey label, the search,
 * Filter and ‹ › on one line; under it a row of rounded icons with the name and dish count. The
 * picked one is solid black with a white icon (orange stays for Charge, brand.md). Phones swipe
 * the row instead of arrows.
 */
export function CategoryRail({
  items,
  value,
  onChange,
  filterCount,
  onFilter,
  search,
}: {
  items: readonly RailCategory[];
  value: string;
  onChange: (id: string) => void;
  /** How many filters are on, shown on the Filter button. */
  filterCount: number;
  onFilter: () => void;
  /** The dish search, on the same line as Filter. */
  search: ReactNode;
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
      <View style={[styles.head, !wide && styles.headPhone]}>
        <Text
          variant="caption"
          accessibilityRole="header"
          style={[styles.label, { color: theme.muted }]}
        >
          {t('ownerPos.categories')}
        </Text>
        <View style={[styles.tools, !wide && styles.toolsPhone]}>
          <View style={wide ? styles.search : styles.searchPhone}>{search}</View>
          <PressableScale
            accessibilityRole="button"
            accessibilityLabel={
              filterCount > 0
                ? t('ownerPos.filterOn', { count: filterCount })
                : t('ownerPos.filter')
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
            <Text variant="caption" style={styles.strong}>
              {t('ownerPos.filter')}
            </Text>
            {filterCount > 0 ? (
              <View style={[styles.count, { backgroundColor: theme.text }]}>
                <Text style={[styles.countText, { color: theme.surface }]}>{filterCount}</Text>
              </View>
            ) : null}
          </PressableScale>
          {/* Arrows only when the categories run past the edge. */}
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
          <Category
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

function Category({ item, on, onPress }: { item: RailCategory; on: boolean; onPress: () => void }) {
  const theme = useTheme();
  const { t } = useTranslation();
  const Icon = ICONS[item.icon];
  return (
    <PressableScale
      accessibilityRole="radio"
      aria-checked={on}
      accessibilityLabel={t('ownerPos.categoryLabel', { name: item.label, count: item.count })}
      onPress={onPress}
      style={styles.item}
    >
      <View
        style={[
          styles.picture,
          on
            ? { backgroundColor: theme.text, borderColor: theme.text }
            : { backgroundColor: theme.surface, borderColor: theme.line },
        ]}
      >
        <Icon size={26} color={on ? theme.surface : theme.text} strokeWidth={1.75} />
      </View>
      <View style={styles.words}>
        <Text
          variant="caption"
          numberOfLines={1}
          style={[styles.name, { color: theme.text }, on && styles.strong]}
        >
          {item.label}
        </Text>
        <Text variant="caption" style={[styles.dishes, { color: theme.meta }]}>
          {t('ownerPos.dishCount', { count: item.count })}
        </Text>
      </View>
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
  head: { flexDirection: 'row', alignItems: 'center', gap: tokens.space[3] },
  headPhone: { flexDirection: 'column', alignItems: 'stretch' },
  // A quiet label: small grey capitals, so the dishes are what stands out.
  label: {
    flex: 1,
    fontSize: 12,
    lineHeight: 16,
    fontWeight: '600',
    letterSpacing: 0.8,
    textTransform: 'uppercase',
  },
  tools: { flexDirection: 'row', alignItems: 'center', gap: tokens.space[2] },
  toolsPhone: { alignSelf: 'stretch' },
  // Rows, so the search box's own flex fills the width across, never down.
  search: { width: 280, flexDirection: 'row' },
  searchPhone: { flex: 1, flexDirection: 'row' },
  filter: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: tokens.space[1] + 2,
    height: 40,
    paddingHorizontal: tokens.space[3],
    borderWidth: 1,
    borderRadius: tokens.owner.controls.radius,
  },
  strong: { fontWeight: '600' },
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
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderRadius: tokens.owner.controls.radius,
  },
  row: { gap: tokens.space[3], paddingVertical: 2 },
  // No card round each one: a rounded icon with the name and count under it (Clarke, 8 Dec 2026).
  item: { width: ITEM, alignItems: 'center', gap: tokens.space[2] },
  picture: {
    width: 64,
    height: 64,
    borderRadius: tokens.radius.lg,
    borderCurve: 'continuous',
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  words: { alignItems: 'center', alignSelf: 'stretch' },
  name: { textAlign: 'center', alignSelf: 'stretch' },
  dishes: { fontSize: 12, lineHeight: 16 },
});
