import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { SlidersHorizontal, UtensilsCrossed } from 'lucide-react-native';
import type { MenuCategory, MenuItem } from '@/lib/api/types';
import { tokens } from '@/theme/tokens';
import { FilterChips } from '@/ui/FilterChips';
import { Text } from '@/ui/Text';
import { useTheme } from '@/ui/theme';
import { CardGrid, EmptyCard } from '../../kit';
import { sectionCounts } from '../../pos/register';
import { DishCard } from './DishCard';

// A card needs about this much width for the photo, the name and the switch; up to 3 across.
const MIN_CARD = 300;
const MAX_COLUMNS = 3;
const GAP = tokens.space[4];

/**
 * The Menu page's dishes (Clarke's picture, 9 Dec 2026): section chips with their dish counts and
 * a Filter button, then the dishes as cards in a grid, in the order guests see them. The grid
 * measures its own width, so it fits as many cards across as there is room for.
 */
export function MenuGrid({
  sections,
  dishes,
  shown,
  section,
  onSection,
  filtering,
  filterOn,
  onFilter,
  onShowAll,
  onNewSection,
  currency,
  timeZone,
  onEditDish,
  onToggleDish,
}: {
  sections: MenuCategory[];
  /** Every dish, for the chip counts. */
  dishes: MenuItem[];
  /** The dishes the grid shows now: section, filter and search applied. */
  shown: MenuItem[];
  section: string;
  onSection: (id: string) => void;
  /** A section, filter or search is narrowing the grid. */
  filtering: boolean;
  /** The Filter sheet has something picked, so its button shows as on. */
  filterOn: boolean;
  onFilter: () => void;
  onShowAll: () => void;
  onNewSection: () => void;
  currency: string;
  timeZone: string;
  onEditDish: (item: MenuItem) => void;
  onToggleDish: (item: MenuItem) => void;
}) {
  const theme = useTheme();
  const { t } = useTranslation();
  const [width, setWidth] = useState(0);
  const columns = Math.max(1, Math.min(MAX_COLUMNS, Math.floor((width + GAP) / (MIN_CARD + GAP))));
  const counts = sectionCounts(dishes);
  const names = new Map(sections.map((s) => [s.id, s.name.en]));

  if (sections.length === 0) {
    return (
      <EmptyCard
        icon={UtensilsCrossed}
        title={t('ownerMenu.noSections')}
        description={t('ownerMenu.noSectionsBody')}
        actionLabel={t('ownerMenu.newSection')}
        onAction={onNewSection}
      />
    );
  }

  return (
    <View style={styles.stack} onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
      <View style={styles.chipsRow}>
        <View style={styles.chips}>
          <FilterChips<string>
            label={t('ownerMenu.sections')}
            value={section}
            onChange={onSection}
            items={[
              { id: 'all', label: t('ownerMenu.filter.all'), count: counts.all ?? 0 },
              ...sections.map((s) => ({ id: s.id, label: s.name.en, count: counts[s.id] ?? 0 })),
            ]}
          />
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('ownerMenu.grid.filter')}
          aria-pressed={filterOn}
          onPress={onFilter}
          style={({ pressed }) => [
            styles.filter,
            {
              borderColor: filterOn ? theme.ink : theme.line,
              backgroundColor: filterOn ? theme.tint : pressed ? theme.wash : theme.surface,
            },
          ]}
        >
          <SlidersHorizontal size={18} color={filterOn ? theme.badgeInk : theme.text} />
          <Text variant="body" style={{ color: filterOn ? theme.badgeInk : theme.text }}>
            {t('ownerMenu.grid.filter')}
          </Text>
        </Pressable>
      </View>

      {filtering ? (
        <Text variant="caption" style={{ color: theme.muted }}>
          {t('ownerMenu.showing', { count: shown.length })}
        </Text>
      ) : null}

      {shown.length === 0 ? (
        <EmptyCard
          icon={UtensilsCrossed}
          title={t('ownerMenu.noMatch')}
          description={t('ownerMenu.noMatchBody')}
          actionLabel={t('ownerMenu.showAll')}
          onAction={onShowAll}
        />
      ) : width > 0 ? (
        <CardGrid columns={columns} gap={GAP}>
          {shown.map((item) => (
            <DishCard
              key={item.id}
              item={item}
              section={names.get(item.categoryId) ?? t('ownerMenu.noSection')}
              currency={currency}
              timeZone={timeZone}
              shared={columns > 1}
              onToggle={() => onToggleDish(item)}
              onEdit={() => onEditDish(item)}
            />
          ))}
        </CardGrid>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  stack: { gap: tokens.space[4] },
  chipsRow: { flexDirection: 'row', alignItems: 'center', gap: tokens.space[3] },
  chips: { flex: 1, minWidth: 0 },
  filter: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: tokens.space[2],
    height: 40,
    paddingHorizontal: tokens.space[4],
    borderWidth: 1,
    borderRadius: tokens.owner.controls.radius,
  },
});
