import { useState, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { UtensilsCrossed } from 'lucide-react-native';
import type { MenuCategory, MenuItem } from '@/lib/api/types';
import { tokens } from '@/theme/tokens';
import { Text } from '@/ui/Text';
import { useTheme } from '@/ui/theme';
import { CardGrid, CategoryRail, EmptyCard } from '../../kit';
import { categoryIcon } from '../../pos/categoryIcon';
import { sectionCounts } from '../../pos/register';
import { DishCard } from './DishCard';
import { studioGridColumns } from './menuStudioLayout';

const GAP = tokens.space[4];
const SPLIT_GAP = 10;

/**
 * The Menu page's dishes: organized search & filter row, compact category chips directly on the
 * page canvas, then standalone FoodCards (mini cards in split Menu Studio) in guest order.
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
  split = false,
  filterBar,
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
  /** Desktop split Menu Studio: render compact half-size dish cards beside the preview studio. */
  split?: boolean;
  /** Organized search & filter controls placed directly above the category chips. */
  filterBar?: ReactNode;
  onEditDish: (item: MenuItem) => void;
  onToggleDish: (item: MenuItem) => void;
}) {
  const theme = useTheme();
  const { t } = useTranslation();
  const [width, setWidth] = useState(0);
  const gap = split ? SPLIT_GAP : GAP;
  const columns = studioGridColumns(width, split);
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
      <View style={styles.controlsGroup}>
        {filterBar}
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
        <CardGrid columns={columns} gap={gap}>
          {shown.map((item) => (
            <DishCard
              key={item.id}
              item={item}
              currency={currency}
              timeZone={timeZone}
              compact={split}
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
  stack: { gap: tokens.space[3] },
  controlsGroup: { gap: tokens.space[2] + 2 },
});
