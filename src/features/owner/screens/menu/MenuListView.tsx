import { Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Plus, UtensilsCrossed } from 'lucide-react-native';
import type { MenuCategory, MenuItem } from '@/lib/api/types';
import { tokens } from '@/theme/tokens';
import { Text } from '@/ui/Text';
import { useTheme } from '@/ui/theme';
import { EmptyCard } from '../../kit';
import { filterDishes } from './deskFilter';
import { groupDishes } from './groupDishes';
import { SectionGroup } from './SectionGroup';

/**
 * The menu as a list: one card per section in guest order with its dishes inside. The section
 * (tabs under the title) and the search (in the header) come from the page. With no search or
 * section picked, empty sections stay so you can add to them; with one, only sections with a
 * match show.
 */
export function MenuListView({
  sections,
  dishes,
  currency,
  timeZone,
  onAddDish,
  onEditDish,
  onToggleDish,
  onNewSection,
  onReorder,
  section,
  onSection,
  query,
  onQuery,
}: {
  /** "all", or the id of the one section to show. */
  section: string;
  onSection: (id: string) => void;
  /** The search typed in the page header. */
  query: string;
  onQuery: (next: string) => void;
  sections: MenuCategory[];
  dishes: MenuItem[];
  currency: string;
  timeZone: string;
  onAddDish: (sectionId: string) => void;
  onEditDish: (item: MenuItem) => void;
  onToggleDish: (item: MenuItem) => void;
  onNewSection: () => void;
  /** A dish dragged to a new place in its section. */
  onReorder: (dishes: MenuItem[], orderedIds: string[]) => void;
}) {
  const theme = useTheme();
  const { t } = useTranslation();
  const order = sections.map((s) => s.id);
  const shown = filterDishes(dishes, order, { status: 'all', section, query });
  const filtering = section !== 'all' || query.trim() !== '';
  const groups = groupDishes(shown, order, { keepEmpty: !filtering });
  const total = (id: string) => dishes.filter((d) => d.categoryId === id).length;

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
    <View style={styles.stack}>
      {filtering ? (
        <Text variant="caption" style={{ color: theme.muted }}>
          {t('ownerMenu.showing', { count: shown.length })}
        </Text>
      ) : null}
      {groups.length === 0 ? (
        <EmptyCard
          icon={UtensilsCrossed}
          title={t('ownerMenu.noMatch')}
          description={t('ownerMenu.noMatchBody')}
          actionLabel={t('ownerMenu.showAll')}
          onAction={() => {
            onSection('all');
            onQuery('');
          }}
        />
      ) : (
        groups.map(({ sectionId, dishes: inSection }) => {
          const sec = sections.find((s) => s.id === sectionId);
          return (
            <SectionGroup
              key={sectionId}
              section={sec}
              name={sec?.name.en ?? t('ownerMenu.noSection')}
              total={total(sectionId)}
              dishes={inSection}
              currency={currency}
              timeZone={timeZone}
              draggable={query.trim() === ''}
              onAddDish={() => onAddDish(sectionId)}
              onEditDish={onEditDish}
              onToggleDish={onToggleDish}
              onReorder={onReorder}
            />
          );
        })
      )}
      {filtering ? null : (
        <Pressable
          accessibilityRole="button"
          onPress={onNewSection}
          style={({ pressed }) => [
            styles.addSection,
            { borderColor: theme.line },
            pressed && { backgroundColor: theme.wash },
          ]}
        >
          <Plus size={18} color={theme.text} />
          <Text variant="button">{t('ownerMenu.addSection')}</Text>
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  // 20 px between the toolbar, each section and the add button.
  stack: { gap: tokens.space[5] },
  addSection: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    minHeight: 48,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderRadius: tokens.owner.controls.cardRadius,
  },
});
