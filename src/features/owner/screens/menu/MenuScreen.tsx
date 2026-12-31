import { useState } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import { useRouter } from 'expo-router';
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
import { MenuStudioPreview } from './MenuStudioPreview';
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

type Sheet =
  'sections' | 'filter' | 'reorder' | 'library' | 'import' | 'templates' | 'studio' | 'print';

/**
 * Cravins Menu Studio: uncluttered header, organized search + filter + category chips above
 * compact half-size dish cards on the left, and a spacious live iPhone preview + customization
 * tools studio on the right.
 */
export function MenuScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const venueId = useOwnerSession((state) => state.venueId) ?? '';
  const desk = useMenuDesk(venueId);
  const { wide, desktop } = useOwnerLayout();
  const { width: windowWidth } = useWindowDimensions();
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

  const splitStudio = desktop && sections.length > 0 && Boolean(desk.venue.data);
  const sideBySideTools = windowWidth >= 1220;
  const filterBar =
    sections.length > 0 ? (
      <View style={styles.filterBar}>
        <View style={styles.searchSlot}>
          <SearchBox value={query} onChange={setQuery} label={t('ownerMenu.search')} />
        </View>
        <FilterButton count={status === 'all' ? 0 : 1} onPress={() => setSheet('filter')} />
      </View>
    ) : null;

  return (
    <OwnerPage
      width="wide"
      title={t('owner.menu')}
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
              onTemplates={() => setSheet('templates')}
              onPreview={() => router.push('/owner/branding')}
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
        onRetry={() => {
          void desk.venue.refetch();
          void desk.menu.refetch();
        }}
      >
        <View style={splitStudio ? styles.studio : undefined}>
          <View style={splitStudio ? styles.studioLeft : undefined}>
            <MenuGrid
              sections={sections}
              dishes={all}
              shown={shown}
              section={section}
              onSection={setSection}
              filtering={section !== 'all' || status !== 'all' || query.trim() !== ''}
              onShowAll={showAll}
              onNewSection={() => setEditingSection(null)}
              onTemplates={() => setSheet('templates')}
              currency={desk.currency}
              timeZone={desk.timeZone}
              split={splitStudio}
              filterBar={filterBar}
              onEditDish={(item) => setDish(item.id)}
              onToggleDish={(item) => desk.toggle.mutate(item)}
            />
          </View>
          {splitStudio && desk.venue.data ? (
            <View style={sideBySideTools ? styles.studioRightWide : styles.studioRight}>
              <MenuStudioPreview
                venue={desk.venue.data}
                categories={sections}
                dishes={all}
                sideBySide={sideBySideTools}
                onCustomize={() => router.push('/owner/branding')}
              />
            </View>
          ) : null}
        </View>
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
            visible={sheet === 'import' || sheet === 'templates'}
            venueId={venueId}
            slug={desk.venue.data.slug}
            currency={desk.currency}
            initialMode={sheet === 'templates' ? 'templates' : 'files'}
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
  filterBar: { flexDirection: 'row', alignItems: 'center', gap: tokens.space[2] },
  searchSlot: { flex: 1, minWidth: 0 },
  studio: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: tokens.space[5],
  },
  studioLeft: { flex: 1, minWidth: 0 },
  studioRight: { width: 400 },
  studioRightWide: { width: 584 },
});
