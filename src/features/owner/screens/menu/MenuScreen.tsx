import { useState } from 'react';
import { StyleSheet, View, useWindowDimensions } from 'react-native';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import type { MenuCategory, MenuItem } from '@/lib/api/types';
import { useOwnerSession } from '@/features/session';
import { Text } from '@/ui/Text';
import { tokens } from '@/theme/tokens';
import { DeskWait, OwnerPage } from '../../chrome/OwnerPage';
import { PageTabs } from '../../chrome/PageTabs';
import { ConfirmDialog, HeaderAdd, Segmented } from '../../kit';
import { LiveMenu, type Audience } from './live/LiveMenu';
import { AddOnLibrarySheet } from './AddOnLibrarySheet';
import { filterDishes } from './deskFilter';
import { MenuListView } from './MenuListView';
import { MenuToolbar } from './MenuToolbar';
import { PricesSheet } from './PricesSheet';
import { SectionEditor } from './SectionEditor';
import { SectionsSheet } from './SectionsSheet';
import { useMenuDesk } from './useMenuDesk';

// From this window width the dish list and the guest preview fit side by side (canvas: a 600 px
// list, 40 px gap, a 360 px preview, beside the 248 px sidebar).
const SIDE_BY_SIDE = 1280;

type Pending =
  | { kind: 'item'; item: MenuItem }
  | { kind: 'section'; section: MenuCategory }
  | { kind: 'soldOut'; items: MenuItem[] };

/**
 * The menu builder (design canvas): on a desktop the dish list on the left and the guest preview
 * (online ordering or walk-in) on the right; on smaller screens a switch between them;
 * the dish and section editors; and the confirmations for deleting and for marking everything
 * sold out. The sections are slim tabs under the title (Clarke,
 * 1 Dec 2026: the tabs filter the list; the page itself keeps its layout).
 */
export function MenuScreen() {
  const { t } = useTranslation();
  const venueId = useOwnerSession((state) => state.venueId) ?? '';
  const desk = useMenuDesk(venueId);
  const router = useRouter();
  const { width } = useWindowDimensions();
  const split = width >= SIDE_BY_SIDE;
  // Side by side, the list is always there and the switch picks the preview; on smaller screens
  // the switch picks between the list and the two previews.
  const [picked, setPicked] = useState<Audience | 'list' | null>(null);
  const mode = picked ?? 'list';
  const [audience, setAudience] = useState<Audience>('online');
  // The section tab: "all", or one section's id.
  const [section, setSection] = useState('all');
  // The search in the header.
  const [query, setQuery] = useState('');
  const [editingSection, setEditingSection] = useState<MenuCategory | null | undefined>(undefined);
  const [sectionsOpen, setSectionsOpen] = useState(false);
  const [pending, setPending] = useState<Pending | null>(null);
  // The dishes "Change prices" works on: the ones listed when it was opened.
  const [pricing, setPricing] = useState<MenuItem[] | null>(null);
  const [libraryOpen, setLibraryOpen] = useState(false);

  const all = desk.menu.data?.items ?? [];
  // Food sections first, then drinks, each in the order guests see them.
  const sections = [...desk.sectionsOf('food'), ...desk.sectionsOf('drinks')];
  const sectionCount = (id: string) => all.filter((i) => i.categoryId === id).length;
  // The dishes the list shows right now: what the ⋮ actions and Change prices work on.
  const shown = filterDishes(
    all,
    sections.map((s) => s.id),
    { status: 'all', section, query },
  );
  // Dishes open on their own page (canvas), so the menu keeps its scroll place behind them.
  const addDish = (sectionId?: string) =>
    router.push(sectionId ? `/owner/menu/dish/new?section=${sectionId}` : '/owner/menu/dish/new');
  const editDish = (item: MenuItem) => router.push(`/owner/menu/dish/${item.id}`);

  const confirm = () => {
    if (!pending) return;
    if (pending.kind === 'item') desk.removeItem.mutate(pending.item.id);
    if (pending.kind === 'section') desk.removeSection.mutate(pending.section.id);
    if (pending.kind === 'soldOut') desk.setAll.mutate({ items: pending.items, available: false });
    setPending(null);
  };

  const list = (
    <MenuListView
      section={section}
      onSection={setSection}
      sections={sections}
      dishes={all}
      currency={desk.currency}
      timeZone={desk.timeZone}
      query={query}
      onQuery={setQuery}
      onAddDish={addDish}
      onEditDish={editDish}
      onToggleDish={(item) => desk.toggle.mutate(item)}
      onNewSection={() => setEditingSection(null)}
      onReorder={(dishes, orderedIds) => desk.reorderDishes.mutate({ dishes, orderedIds })}
    />
  );
  const preview = (who: Audience, stacked: boolean) =>
    desk.venue.data ? (
      <LiveMenu
        audience={who}
        stacked={stacked}
        venue={desk.venue.data}
        sections={sections}
        dishes={all}
        onEditDish={editDish}
        onAddDish={addDish}
        onEditSection={setEditingSection}
        onReorder={(dishes, orderedIds) => desk.reorderDishes.mutate({ dishes, orderedIds })}
      />
    ) : null;

  return (
    <OwnerPage
      width="mid"
      title={t('owner.menu')}
      // The section tabs filter the list, so they show wherever the list does.
      tabs={
        sections.length > 0 && (split || mode === 'list') ? (
          <PageTabs<string>
            label={t('ownerMenu.sections')}
            value={section}
            onChange={setSection}
            tabs={[
              { id: 'all', label: t('ownerMenu.filter.all') },
              ...sections.map((x) => ({ id: x.id, label: x.name.en })),
            ]}
          />
        ) : undefined
      }
      // Search and the ⋮ menu sit in the header, before Add dish (Clarke, 1 Dec 2026).
      tools={
        sections.length > 0 && (split || mode === 'list') ? (
          <MenuToolbar
            query={query}
            onQuery={setQuery}
            busy={desk.setAll.isPending || desk.setPrices.isPending}
            onSections={() => setSectionsOpen(true)}
            onAllOff={() => setPending({ kind: 'soldOut', items: shown })}
            onAllOn={() => desk.setAll.mutate({ items: shown, available: true })}
            onPrices={() => setPricing(shown)}
            onLibrary={() => setLibraryOpen(true)}
          />
        ) : undefined
      }
      action={
        <HeaderAdd
          label={t('ownerMenu.addDish')}
          onPress={() => addDish()}
          disabled={sections.length === 0}
        />
      }
    >
      <DeskWait
        loading={desk.menu.isPending || desk.venue.isPending}
        error={desk.menu.isError || desk.venue.isError}
        onRetry={() => void desk.menu.refetch()}
      >
        {split ? (
          <View style={styles.split}>
            <View style={styles.list}>{list}</View>
            <View style={styles.aside}>
              <Text variant="title" accessibilityRole="header">
                {t('ownerMenu.previewTitle')}
              </Text>
              <Segmented
                label={t('ownerMenu.live.mode')}
                value={audience}
                onChange={setAudience}
                options={[
                  { id: 'online', label: t('ownerMenu.live.online') },
                  { id: 'walkin', label: t('ownerMenu.live.walkIn') },
                ]}
              />
              {preview(audience, true)}
            </View>
          </View>
        ) : (
          <>
            <Segmented
              label={t('ownerMenu.live.mode')}
              value={mode}
              onChange={setPicked}
              options={[
                { id: 'list', label: t('ownerMenu.live.list') },
                { id: 'online', label: t('ownerMenu.live.online') },
                { id: 'walkin', label: t('ownerMenu.live.walkIn') },
              ]}
            />
            {mode === 'list' ? list : preview(mode, false)}
          </>
        )}
      </DeskWait>

      <SectionsSheet
        visible={sectionsOpen}
        onClose={() => setSectionsOpen(false)}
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
      {libraryOpen && desk.venue.data ? (
        <AddOnLibrarySheet
          venueId={venueId}
          slug={desk.venue.data.slug}
          library={desk.menu.data?.modifierGroups ?? []}
          dishes={all}
          onClose={() => setLibraryOpen(false)}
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
          pending?.kind === 'item'
            ? t('ownerMenu.confirmDeleteDish', { name: pending.item.name.en })
            : pending?.kind === 'section'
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
  split: { flexDirection: 'row', alignItems: 'flex-start', gap: tokens.space[10] },
  list: { flex: 1, maxWidth: 600, minWidth: 0 },
  aside: { width: 360, gap: tokens.space[4] },
});
