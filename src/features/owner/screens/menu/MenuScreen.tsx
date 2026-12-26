import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import type { MenuCategory, MenuItem } from '@/lib/api/types';
import { useOwnerSession } from '@/features/session';
import { tokens } from '@/theme/tokens';
import { useOwnerLayout } from '../../chrome/layout';
import { DeskWait, OwnerPage } from '../../chrome/OwnerPage';
import { FilterButton, HeaderAdd, SearchBox } from '../../kit';
import { AddOnLibrarySheet } from './AddOnLibrarySheet';
import { DishDrawer } from './DishDrawer';
import type { UploadedDishPhoto } from './dishPhotoQueue';
import { filterDishes, type DishFilter } from './deskFilter';
import { MenuConfirm, type MenuPending } from './MenuConfirm';
import { MenuFilterSheet } from './MenuFilterSheet';
import { MenuGrid } from './MenuGrid';
import { MenuToolbar } from './MenuToolbar';
import { PricesSheet } from './PricesSheet';
import { PublishButton } from './PublishButton';
import { ReorderSheet } from './ReorderSheet';
import { SectionEditor } from './SectionEditor';
import { SectionsSheet } from './SectionsSheet';
import { useMenuDesk } from './useMenuDesk';
import { Button, SlimButtons } from '@/ui/Button';
import { isPublished, menuStyleOf } from '@/lib/menuStyle';
import { useSaveVenue } from '../../data/useSaveVenue';
import { MenuImportSheet } from './import/MenuImportSheet';
import { PrintMenuSheet } from './print/PrintMenuSheet';
import { canPrintMenu } from './print/printWindow';
import { PhotoStudioSheet } from './studio/PhotoStudioSheet';

type Sheet = 'sections' | 'filter' | 'reorder' | 'library' | 'import' | 'studio' | 'print';

/**
 * The menu builder (Clarke, 9 Dec 2026: the guest previews are gone): the Register's category
 * tiles, then every dish as a card with an on-the-menu switch. Adding or editing a dish opens a
 * drawer over the grid, so the grid keeps its place. The header has search and Filter, Add dish,
 * then Import menu, Photo Studio, Publish menu (View menu once published) and the ☰ menu.
 */
export function MenuScreen() {
  const { t } = useTranslation();
  const venueId = useOwnerSession((state) => state.venueId) ?? '';
  const desk = useMenuDesk(venueId);
  const { wide } = useOwnerLayout();
  const save = useSaveVenue(venueId);
  // The dish open in the drawer: "new" to add one, else its id.
  const [dish, setDish] = useState<string | null>(null);
  const [photoQueue, setPhotoQueue] = useState<UploadedDishPhoto[]>([]);
  const [section, setSection] = useState('all');
  const [status, setStatus] = useState<DishFilter>('all');
  const [query, setQuery] = useState('');
  const [sheet, setSheet] = useState<Sheet | null>(null);
  const [editingSection, setEditingSection] = useState<MenuCategory | null | undefined>(undefined);
  const [pending, setPending] = useState<MenuPending | null>(null);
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
  const addDish = () => {
    setPhotoQueue([]);
    setDish('new');
  };
  const published = desk.venue.data ? isPublished(desk.venue.data) : false;
  const showAll = () => {
    setSection('all');
    setStatus('all');
    setQuery('');
  };

  const confirm = () => {
    if (!pending) return;
    if (pending.kind === 'section') desk.removeSection.mutate(pending.section.id);
    if (pending.kind === 'soldOut') desk.setAll.mutate({ items: pending.items, available: false });
    if (pending.kind === 'unpublish') save.mutate({ published: false });
    setPending(null);
  };

  return (
    <OwnerPage
      width="wide"
      title={t('owner.menu')}
      // Search and Filter sit in the header before Add dish, as on the Register; Publish (or View
      // menu) and the ☰ menu go last (Clarke, 9 Dec 2026).
      tools={
        sections.length > 0 ? (
          <View style={styles.tools}>
            {/* 300 px on wide screens; on a phone it shrinks so Filter fits beside it. */}
            <SearchBox
              value={query}
              onChange={setQuery}
              label={t('ownerMenu.search')}
              fixed={wide}
            />
            <FilterButton count={status === 'all' ? 0 : 1} onPress={() => setSheet('filter')} />
          </View>
        ) : undefined
      }
      more={
        <View style={styles.tools}>
          <SlimButtons.Provider value>
            <Button
              label={t('ownerMenu.import.button')}
              tone="secondary"
              size="md"
              onPress={() => setSheet('import')}
            />
            {wide && all.length > 0 ? (
              <Button
                label={t('ownerMenu.studio.button')}
                tone="secondary"
                size="md"
                onPress={() => setSheet('studio')}
              />
            ) : null}
          </SlimButtons.Provider>
          {desk.venue.data ? <PublishButton venue={desk.venue.data} /> : null}
          {sections.length > 0 ? (
            <MenuToolbar
              busy={desk.setAll.isPending || desk.setPrices.isPending}
              onImport={() => setSheet('import')}
              onPhotoStudio={() => setSheet('studio')}
              onPrintMenu={canPrintMenu && all.length > 0 ? () => setSheet('print') : undefined}
              onSections={() => setSheet('sections')}
              onReorder={() => setSheet('reorder')}
              onAllOff={() => setPending({ kind: 'soldOut', items: shown })}
              onAllOn={() => desk.setAll.mutate({ items: shown, available: true })}
              onPrices={() => setPricing(shown)}
              onLibrary={() => setSheet('library')}
              onUnpublish={published ? () => setPending({ kind: 'unpublish' }) : undefined}
            />
          ) : null}
        </View>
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
        <MenuGrid
          sections={sections}
          dishes={all}
          shown={shown}
          section={section}
          onSection={setSection}
          filtering={section !== 'all' || status !== 'all' || query.trim() !== ''}
          onShowAll={showAll}
          onNewSection={() => setEditingSection(null)}
          currency={desk.currency}
          timeZone={desk.timeZone}
          onEditDish={(item) => setDish(item.id)}
          onToggleDish={(item) => desk.toggle.mutate(item)}
        />
      </DeskWait>

      {dish ? (
        <DishDrawer
          venueId={venueId}
          dishId={dish}
          photoQueue={photoQueue}
          onPhotoQueueChange={setPhotoQueue}
          onClose={() => {
            setDish(null);
            setPhotoQueue([]);
          }}
        />
      ) : null}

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
      {desk.venue.data ? (
        <>
          <MenuImportSheet
            visible={sheet === 'import'}
            venueId={venueId}
            slug={desk.venue.data.slug}
            currency={desk.currency}
            onClose={() => setSheet(null)}
            onAddSingleDish={sections.length > 0 ? addDish : undefined}
            onDishPhotos={
              sections.length > 0
                ? (photos) => {
                    setPhotoQueue(photos);
                    setDish('new');
                  }
                : undefined
            }
          />
          <PhotoStudioSheet
            visible={sheet === 'studio'}
            venueId={venueId}
            slug={desk.venue.data.slug}
            sections={sections}
            dishes={all}
            onClose={() => setSheet(null)}
          />
          {sheet === 'print' ? (
            <PrintMenuSheet
              venueName={desk.venue.data.name}
              tagline={desk.venue.data.tagline}
              slug={desk.venue.data.slug}
              accentColor={desk.venue.data.theme.accent}
              currency={desk.currency}
              menuStyle={menuStyleOf(desk.venue.data.menuStyle)}
              categories={sections}
              dishes={all}
              onClose={() => setSheet(null)}
            />
          ) : null}
        </>
      ) : null}
      <MenuConfirm
        pending={pending}
        dishCount={sectionCount}
        onConfirm={confirm}
        onCancel={() => setPending(null)}
      />
    </OwnerPage>
  );
}

const styles = StyleSheet.create({
  tools: { flexDirection: 'row', alignItems: 'center', gap: tokens.space[2] },
});
