import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { UtensilsCrossed } from 'lucide-react-native';
import type { MenuCategory, MenuItem } from '@/lib/api/types';
import { tokens } from '@/theme/tokens';
import { Text } from '@/ui/Text';
import { useTheme } from '@/ui/theme';
import { CardGrid, EmptyCard } from '../../kit';
import { categoryIcon } from '../../pos/categoryIcon';
import { sectionCounts } from '../../pos/register';
import { CategoryRail } from '../pos/CategoryRail';
import { DishCard } from './DishCard';

// A card needs about this much width for the photo, the name and the switch; up to 3 across.
const MIN_CARD = 300;
const MAX_COLUMNS = 3;
const GAP = tokens.space[4];

/**
 * The Menu page's dishes (Clarke's picture, 9 Dec 2026): the Register's category tiles (an icon,
 * the name and its dish count; Clarke picked them over chips), then the dishes as cards in a grid,
 * in the order guests see them. The grid measures its own width, so it fits as many cards across
 * as there is room for. Search and Filter are in the page header, as on the Register.
 */
export function MenuGrid({
  sections,
  dishes,
  shown,
  section,
  onSection,
  filtering,
  onShowAll,
  onNewSection,
  currency,
  timeZone,
  onEditDish,
  onToggleDish,
}: {
  sections: MenuCategory[];
  /** Every dish, for the category counts. */
  dishes: MenuItem[];
  /** The dishes the grid shows now: category, filter and search applied. */
  shown: MenuItem[];
  section: string;
  onSection: (id: string) => void;
  /** A category, filter or search is narrowing the grid. */
  filtering: boolean;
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
      <CategoryRail
        value={section}
        onChange={onSection}
        items={[
          { id: 'all', label: t('ownerMenu.filter.all'), count: counts.all ?? 0, icon: 'all' },
          ...sections.map((s) => ({
            id: s.id,
            label: s.name.en,
            count: counts[s.id] ?? 0,
            icon: categoryIcon(s.name.en, s.kind),
          })),
        ]}
      />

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
});
