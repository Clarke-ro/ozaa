import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import type { MenuCategory, MenuItem } from '@/lib/api/types';
import { useOwnerSession } from '@/features/session';
import { tokens } from '@/theme/tokens';
import { DeskWait, OwnerPage } from '../../chrome/OwnerPage';
import { ConfirmDialog, HeaderAdd, SearchBox } from '../../kit';
import { AddOnLibrarySheet } from './AddOnLibrarySheet';
import { filterDishes, type DishFilter } from './deskFilter';
import { MenuFilterSheet } from './MenuFilterSheet';
import { MenuGrid } from './MenuGrid';
import { MenuToolbar } from './MenuToolbar';
import { PricesSheet } from './PricesSheet';
import { PublishMenuCard } from './PublishMenuCard';
import { ReorderSheet } from './ReorderSheet';
import { SectionEditor } from './SectionEditor';
import { SectionsSheet } from './SectionsSheet';
import { useMenuDesk } from './useMenuDesk';

type Pending = { kind: 'section'; section: MenuCategory } | { kind: 'soldOut'; items: MenuItem[] };

type Sheet = 'sections' | 'filter' | 'reorder' | 'library';

/**
 * The menu builder (Clarke, 9 Dec 2026: the guest previews are gone): the publish switch, section
 * chips with counts and Filter, then every dish as a card with an
 * on-the-menu switch. Search sits in the header before Add dish, and the ⋮ menu last. Dishes open on
 * their own page, so the grid keeps its scroll place behind them.
 */
export function MenuScreen() {
  const { t } = useTranslation();
  const venueId = useOwnerSession((state) => state.venueId) ?? '';
  const desk = useMenuDesk(venueId);
  const router = useRouter();
  const [section, setSection] = useState('all');
  const [status, setStatus] = useState<DishFilter>('all');
  const [query, setQuery] = useState('');
  const [sheet, setSheet] = useState<Sheet | null>(null);
  const [editingSection, setEditingSection] = useState<MenuCategory | null | undefined>(undefined);
  const [pending, setPending] = useState<Pending | null>(null);
  // The dishes "Change prices" works on: the ones shown when it was opened.
  const [pricing, setPricing] = useState<MenuItem[] | null>(null);

  const all = desk.menu.data?.items ?? [];
  // Food sections first, then drinks, each in the order guests see them.
  const sections = [...desk.sectionsOf('food'), ...desk.sectionsOf('drinks')];
  const sectionCount = (id: string) => all.filter((i) => i.categoryId === id).length;
  // The dishes the grid shows right now: what the ⋮ actions and Change prices work on.
  const shown = filterDishes(
    all,
    sections.map((s) => s.id),
    { status, section, query },
  );
  const addDish = () => router.push('/owner/menu/dish/new');
  const showAll = () => {
    setSection('all');
    setStatus('all');
    setQuery('');
  };

  const confirm = () => {
    if (!pending) return;
    if (pending.kind === 'section') desk.removeSection.mutate(pending.section.id);
    if (pending.kind === 'soldOut') desk.setAll.mutate({ items: pending.items, available: false });
    setPending(null);
  };

  return (
    <OwnerPage
      width="wide"
      title={t('owner.menu')}
      // Search sits in the header before Add dish (Clarke, 1 Dec 2026); the ⋮ menu goes last,
      // after the venue pill (Clarke, 9 Dec 2026).
      tools={
        sections.length > 0 ? (
          <SearchBox value={query} onChange={setQuery} label={t('ownerMenu.search')} fixed />
        ) : undefined
      }
      more={
        sections.length > 0 ? (
          <MenuToolbar
            busy={desk.setAll.isPending || desk.setPrices.isPending}
            onSections={() => setSheet('sections')}
            onReorder={() => setSheet('reorder')}
            onAllOff={() => setPending({ kind: 'soldOut', items: shown })}
            onAllOn={() => desk.setAll.mutate({ items: shown, available: true })}
            onPrices={() => setPricing(shown)}
            onLibrary={() => setSheet('library')}
          />
        ) : undefined
      }
      action={
        <HeaderAdd
          label={t('ownerMenu.addDish')}
          onPress={addDish}
          disabled={sections.length === 0}
        />
      }
    >
      <DeskWait
        loading={desk.menu.isPending || desk.venue.isPending}
        error={desk.menu.isError || desk.venue.isError}
        onRetry={() => void desk.menu.refetch()}
      >
        <View style={styles.stack}>
          {desk.venue.data ? <PublishMenuCard venue={desk.venue.data} /> : null}
          <MenuGrid
            sections={sections}
            dishes={all}
            shown={shown}
            section={section}
            onSection={setSection}
            filtering={section !== 'all' || status !== 'all' || query.trim() !== ''}
            filterOn={status !== 'all'}
            onFilter={() => setSheet('filter')}
            onShowAll={showAll}
            onNewSection={() => setEditingSection(null)}
            currency={desk.currency}
            timeZone={desk.timeZone}
            onEditDish={(item) => router.push(`/owner/menu/dish/${item.id}`)}
            onToggleDish={(item) => desk.toggle.mutate(item)}
          />
        </View>
      </DeskWait>

      <SectionsSheet
        visible={sheet === 'sections'}
        onClose={() => setSheet(null)}
        sections={sections}
        counts={Object.fromEntries(sections.map((x) => [x.id, sectionCount(x.id)]))}
        busy={desk.move.isPending}
        onMove={(id, direction) =>
          desk.move.mutate({
            id,
            direction,
            kind: sections.find((x) => x.id === id)?.kind ?? 'food',
          })
        }
        onEdit={(s) => setEditingSection(s)}
        onDelete={(s) => setPending({ kind: 'section', section: s })}
        onAdd={() => setEditingSection(null)}
      />
      {sheet === 'filter' ? (
        <MenuFilterSheet
          dishes={all}
          value={status}
          shown={shown.length}
          onChange={setStatus}
          onClose={() => setSheet(null)}
        />
      ) : null}
      {sheet === 'reorder' && sections.length > 0 ? (
        <ReorderSheet
          sections={sections}
          dishes={all}
          start={section}
          onOrder={(dishes, orderedIds) => desk.reorderDishes.mutate({ dishes, orderedIds })}
          onClose={() => setSheet(null)}
        />
      ) : null}
      {editingSection !== undefined ? (
        <SectionEditor
          key={editingSection?.id ?? 'new-section'}
          section={editingSection}
          kind={editingSection?.kind ?? 'food'}
          venueId={venueId}
          onClose={() => setEditingSection(undefined)}
          onSaved={() => {
            setEditingSection(undefined);
            void desk.refresh();
          }}
        />
      ) : null}
      {pricing ? (
        <PricesSheet
          dishes={pricing}
          currency={desk.currency}
          busy={desk.setPrices.isPending}
          onClose={() => setPricing(null)}
          onApply={(percent, step) =>
            desk.setPrices.mutate(
              { items: pricing, percent, step },
              { onSuccess: () => setPricing(null) },
            )
          }
        />
      ) : null}
      {sheet === 'library' && desk.venue.data ? (
        <AddOnLibrarySheet
          venueId={venueId}
          slug={desk.venue.data.slug}
          library={desk.menu.data?.modifierGroups ?? []}
          dishes={all}
          onClose={() => setSheet(null)}
        />
      ) : null}
      <ConfirmDialog
        visible={pending !== null}
        destructive
        title={
          pending?.kind === 'soldOut'
            ? t('ownerMenu.confirmSoldOutTitle', { count: pending.items.length })
            : t('ownerMenu.confirmDeleteTitle')
        }
        message={
          pending?.kind === 'section'
            ? t('ownerMenu.confirmDeleteSection', {
                name: pending.section.name.en,
                count: sectionCount(pending.section.id),
              })
            : t('ownerMenu.confirmSoldOutBody')
        }
        confirmLabel={pending?.kind === 'soldOut' ? t('ownerMenu.allOff') : t('ownerMenu.delete')}
        onConfirm={confirm}
        onCancel={() => setPending(null)}
      />
    </OwnerPage>
  );
}

const styles = StyleSheet.create({
  stack: { gap: tokens.space[5] },
});
