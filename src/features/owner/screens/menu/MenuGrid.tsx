import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { UtensilsCrossed } from 'lucide-react-native';
import type { MenuCategory, MenuItem } from '@/lib/api/types';
import { tokens } from '@/theme/tokens';
import { foodCardColumns } from '@/ui/foodCardColumns';
import { useOwnerLayout } from '../../chrome/layout';
import { EmptyCard, MenuCatalogCard } from '../../kit';
import { POS_GRID_GAP, POS_PHONE_COLUMNS, sectionCounts } from '../../pos/register';
import { DishCard } from './DishCard';

/**
 * The Menu page's dish listing using the exact same shared MenuCatalogCard + CategoryBar +
 * FoodCard layout as the Register, so menu display is consistent across the app.
 */
export function MenuGrid({
  sections,
  dishes,
  shown,
  section,
  onSection,
  filterCount,
  onOpenFilter,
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
  /** Number of active status filters (for the CategoryBar filter badge). */
  filterCount: number;
  onOpenFilter: () => void;
  /** A category, filter or search is narrowing the grid. */
  filtering: boolean;
  onShowAll: () => void;
  onNewSection: () => void;
  currency: string;
  timeZone: string;
  onEditDish: (item: MenuItem) => void;
  onToggleDish: (item: MenuItem) => void;
}) {
  const { t } = useTranslation();
  const { wide } = useOwnerLayout();
  const [width, setWidth] = useState(0);
  const gap = wide ? POS_GRID_GAP : tokens.space[3];
  const columns = wide ? foodCardColumns(width, gap) : POS_PHONE_COLUMNS;
  const counts = sectionCounts(dishes);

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

  const categories = [
    { id: 'all', label: t('ownerMenu.filter.all'), count: counts.all ?? 0 },
    ...sections.map((s) => ({
      id: s.id,
      label: s.name.en,
      count: counts[s.id] ?? 0,
    })),
  ];

  return (
    <MenuCatalogCard
      categories={categories}
      section={section}
      onSection={onSection}
      filterCount={filterCount}
      onOpenFilter={onOpenFilter}
      statusNote={filtering ? t('ownerMenu.showing', { count: shown.length }) : null}
      columns={columns}
      gap={gap}
      compactPad={!wide}
      onGridWidth={setWidth}
      empty={
        <EmptyCard
          icon={UtensilsCrossed}
          title={t('ownerMenu.noMatch')}
          description={t('ownerMenu.noMatchBody')}
          actionLabel={t('ownerMenu.showAll')}
          onAction={onShowAll}
        />
      }
    >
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
    </MenuCatalogCard>
  );
}
