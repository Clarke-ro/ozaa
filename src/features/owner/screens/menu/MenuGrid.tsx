import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { UtensilsCrossed } from 'lucide-react-native';
import type { MenuCategory, MenuItem } from '@/lib/api/types';
import { tokens } from '@/theme/tokens';
import { Text } from '@/ui/Text';
import { foodCardColumns } from '@/ui/foodCardColumns';
import { useTheme } from '@/ui/theme';
import { CardGrid, CategoryRail, EmptyCard } from '../../kit';
import { categoryIcon } from '../../pos/categoryIcon';
import { sectionCounts } from '../../pos/register';
import { DishCard } from './DishCard';

const GAP = tokens.space[4];

/**
 * The Menu page's dishes: compact category chips directly on the page canvas (icon, name, and
 * dish count), then standalone white FoodCards in a responsive grid, in the order guests see them.
 * Search and Filter sit in the page header.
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
  onTemplates,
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
  onTemplates?: () => void;
  currency: string;
  timeZone: string;
  onEditDish: (item: MenuItem) => void;
  onToggleDish: (item: MenuItem) => void;
}) {
  const theme = useTheme();
  const { t } = useTranslation();
  const [width, setWidth] = useState(0);
  const columns = foodCardColumns(width, GAP);
  const counts = sectionCounts(dishes);

  if (sections.length === 0) {
    return (
      <EmptyCard
        icon={UtensilsCrossed}
        title={t('ownerMenu.noSections')}
        description={t('ownerMenu.noSectionsBody')}
        actionLabel={onTemplates ? t('ownerMenu.templates.emptyAction') : t('ownerMenu.newSection')}
        onAction={onTemplates ?? onNewSection}
      />
    );
  }

  return (
    <View
      testID="owner-menu-grid"
      style={styles.stack}
      onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
    >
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
              currency={currency}
              timeZone={timeZone}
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
