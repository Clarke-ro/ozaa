import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { UtensilsCrossed } from 'lucide-react-native';
import PanelLeftOpen from 'lucide-react-native/icons/panel-left-open';
import type { MenuCategory } from '@/lib/api/types';
import { useOwnerSession } from '@/features/session';
import { menuStyleOf } from '@/lib/menuStyle';
import { tokens } from '@/theme/tokens';
import { Button, SlimButtons } from '@/ui/Button';
import { useTheme } from '@/ui/theme';
import { useOwnerLayout } from '../../chrome/layout';
import { DeskWait, OwnerPage } from '../../chrome/OwnerPage';
import { useSaveVenue } from '../../data/useSaveVenue';
import { FilterButton, HeaderAdd, SearchBox } from '../../kit';
import { DishDrawer } from './DishDrawer';
import { filterDishes, type DishFilter } from './deskFilter';
import { MenuConfirm, type MenuPending } from './MenuConfirm';
import { MenuFilterSheet } from './MenuFilterSheet';
import { MenuGrid } from './MenuGrid';
import { MenuStudioPreview } from './MenuStudioPreview';
import { MenuToolbar } from './MenuToolbar';
import { PublishButton } from './PublishButton';
import { ReorderSheet } from './ReorderSheet';
import { SectionEditor } from './SectionEditor';
import { SectionsSheet } from './SectionsSheet';
import { MenuImportSheet } from './import/MenuImportSheet';
import {
  collapseCustomize,
  INITIAL_STUDIO_STATE,
  pickStudioTool,
  toggleCustomize,
  type StudioWorkspaceState,
} from './menuStudioLayout';
import { PrintMenuSheet } from './print/PrintMenuSheet';
import { canPrintMenu } from './print/printWindow';
import { useMenuDesk } from './useMenuDesk';

type Sheet = 'sections' | 'filter' | 'reorder' | 'import' | 'print';

/**
 * Cravins Menu Studio:
 * - Clean 3-button desktop header (Add dish, Import menu, Publish/Unpublish toggle).
 * - Left: organized search + filter + category chips over clean single-line dish cards (no toggles).
 * - Center: full-bleed live iPhone preview.
 * - Far right: clean narrow vertical dock card (Template, Layout, Color, Font, Reorder, Sections,
 *   Print PDF). Expanding Customize collapses the dish panel to a slim left strip so the preview
 *   and full customization tools share the entire workspace.
 */
export function MenuScreen() {
  const { t } = useTranslation();
  const theme = useTheme();
  const router = useRouter();
  const venueId = useOwnerSession((state) => state.venueId) ?? '';
  const desk = useMenuDesk(venueId);
  const { desktop } = useOwnerLayout();
  const save = useSaveVenue(venueId);

  const [dish, setDish] = useState<string | null>(null);
  const [section, setSection] = useState('all');
  const [status, setStatus] = useState<DishFilter>('all');
  const [query, setQuery] = useState('');
  const [sheet, setSheet] = useState<Sheet | null>(null);
  const [editingSection, setEditingSection] = useState<MenuCategory | null | undefined>(undefined);
  const [pending, setPending] = useState<MenuPending | null>(null);
  const [studio, setStudio] = useState<StudioWorkspaceState>(INITIAL_STUDIO_STATE);

  const all = desk.menu.data?.items ?? [];
  const sections = [...desk.sectionsOf('food'), ...desk.sectionsOf('drinks')];
  const sectionCount = (id: string) => all.filter((i) => i.categoryId === id).length;
  const shown = filterDishes(
    all,
    sections.map((s) => s.id),
    { status, section, query },
  );

  const showAll = () => {
    setSection('all');
    setStatus('all');
    setQuery('');
  };

  const confirm = () => {
    if (!pending) return;
    if (pending.kind === 'section') desk.removeSection.mutate(pending.section.id);
    if (pending.kind === 'unpublish') save.mutate({ published: false });
    setPending(null);
  };

  const splitStudio = desktop && sections.length > 0 && Boolean(desk.venue.data);
  const printAction = canPrintMenu && all.length > 0 ? () => setSheet('print') : undefined;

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
          </SlimButtons.Provider>
          {desk.venue.data ? (
            <PublishButton
              venue={desk.venue.data}
              onUnpublish={() => setPending({ kind: 'unpublish' })}
            />
          ) : null}
          {!splitStudio && sections.length > 0 ? (
            <MenuToolbar
              onPrintMenu={printAction}
              onSections={() => setSheet('sections')}
              onReorder={() => setSheet('reorder')}
            />
          ) : null}
        </View>
      }
      action={
        <HeaderAdd
          label={t('ownerMenu.addDish')}
          onPress={() => setDish('new')}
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
          {splitStudio && studio.customizing ? (
            <View
              testID="collapsed-dishes-rail"
              style={[
                styles.collapsedDishes,
                { backgroundColor: theme.surface, borderColor: theme.line },
              ]}
            >
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t('ownerMenu.studioBar.showDishes')}
                onPress={() => setStudio((s) => collapseCustomize(s))}
                style={({ pressed }) => [
                  styles.railIconBtn,
                  pressed && { backgroundColor: theme.wash },
                ]}
              >
                <PanelLeftOpen size={18} color={theme.text} strokeWidth={2} />
              </Pressable>
              <View style={[styles.railDivider, { backgroundColor: theme.line }]} />
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t('owner.menu')}
                onPress={() => setStudio((s) => collapseCustomize(s))}
                style={({ pressed }) => [
                  styles.railIconBtn,
                  pressed && { backgroundColor: theme.wash },
                ]}
              >
                <UtensilsCrossed size={18} color={theme.text} strokeWidth={1.9} />
              </Pressable>
            </View>
          ) : (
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
                currency={desk.currency}
                timeZone={desk.timeZone}
                split={splitStudio}
                filterBar={filterBar}
                onEditDish={(item) => setDish(item.id)}
              />
            </View>
          )}

          {splitStudio && desk.venue.data ? (
            <View style={studio.customizing ? styles.studioRightExpanded : styles.studioRight}>
              <MenuStudioPreview
                venue={desk.venue.data}
                categories={sections}
                dishes={all}
                customizing={studio.customizing}
                activeTool={studio.activeTool}
                onToggleCustomize={() => setStudio((s) => toggleCustomize(s))}
                onPickTool={(tool) => setStudio((s) => pickStudioTool(s, tool))}
                onReorderDishes={(sectionDishes, orderedIds) =>
                  desk.reorderDishes.mutate({ dishes: sectionDishes, orderedIds })
                }
                onSections={() => setSheet('sections')}
                onPrintMenu={printAction}
                onFullBranding={() => router.push('/owner/branding')}
              />
            </View>
          ) : null}
        </View>
      </DeskWait>

      {dish ? <DishDrawer venueId={venueId} dishId={dish} onClose={() => setDish(null)} /> : null}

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
      {desk.venue.data ? (
        <>
          <MenuImportSheet
            visible={sheet === 'import'}
            venueId={venueId}
            slug={desk.venue.data.slug}
            currency={desk.currency}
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
  collapsedDishes: {
    width: 52,
    borderRadius: 12,
    borderCurve: 'continuous',
    borderWidth: 1,
    padding: 6,
    gap: 4,
    alignItems: 'center',
    boxShadow: '0 4px 16px rgba(17, 17, 17, 0.06)',
  },
  railIconBtn: {
    width: 38,
    height: 38,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  railDivider: { alignSelf: 'stretch', height: StyleSheet.hairlineWidth, marginVertical: 2 },
  studioRight: { width: 432 },
  studioRightExpanded: { flex: 1, minWidth: 0 },
});
