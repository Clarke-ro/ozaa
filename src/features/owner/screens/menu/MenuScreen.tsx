import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import type { MenuCategory, MenuItem } from '@/lib/api/types';
import { useOwnerSession } from '@/features/session';
import { Text } from '@/ui/Text';
import { tokens } from '@/theme/tokens';
import { useTheme } from '@/ui/theme';
import { useOwnerLayout } from '../../chrome/layout';
import { DeskWait, OwnerPage } from '../../chrome/OwnerPage';
import { PageTabs } from '../../chrome/PageTabs';
import { ConfirmDialog, HeaderAdd, Segmented } from '../../kit';
import { LiveMenu, type Audience } from './live/LiveMenu';
import { AddOnGroupSheet, type Editing } from './AddOnGroupSheet';
import { AddOnsTab } from './AddOnsTab';
import { MenuListView } from './MenuListView';
import { PricesSheet } from './PricesSheet';
import { SectionEditor } from './SectionEditor';
import { SectionsList } from './SectionsList';
import { useMenuDesk } from './useMenuDesk';

const TABS = ['dishes', 'sections', 'addOns', 'preview'] as const;
type Tab = (typeof TABS)[number];

type Pending =
  | { kind: 'item'; item: MenuItem }
  | { kind: 'section'; section: MenuCategory }
  | { kind: 'soldOut'; items: MenuItem[] };

/**
 * The menu builder, in four slim tabs (Clarke's Chowdeck screens, 30 Nov 2026): Dishes (a plain
 * table on wide screens, section cards on phones), Sections, Add-ons, and Preview (the guest menu
 * for online ordering or walk-in). Wide screens show "Menu › Dishes" and the venue pill on top.
 * Also the dish and section editors, and the confirmations for deleting and marking sold out.
 */
export function MenuScreen() {
  const { t } = useTranslation();
  const theme = useTheme();
  const venueId = useOwnerSession((state) => state.venueId) ?? '';
  const desk = useMenuDesk(venueId);
  const router = useRouter();
  const { wide } = useOwnerLayout();
  const [tab, setTab] = useState<Tab>('dishes');
  const [audience, setAudience] = useState<Audience>('online');
  const [editingSection, setEditingSection] = useState<MenuCategory | null | undefined>(undefined);
  const [pending, setPending] = useState<Pending | null>(null);
  // The dishes "Change prices" works on: the ones listed when it was opened.
  const [pricing, setPricing] = useState<MenuItem[] | null>(null);
  // The add-on group open in the add-on sheet.
  const [addOn, setAddOn] = useState<Editing | null>(null);

  const all = desk.menu.data?.items ?? [];
  // Food sections first, then drinks, each in the order guests see them.
  const sections = [...desk.sectionsOf('food'), ...desk.sectionsOf('drinks')];
  const sectionCount = (id: string) => all.filter((i) => i.categoryId === id).length;
  // Dishes open on their own page (canvas), so the menu keeps its scroll place behind them.
  const addDish = (sectionId?: string) =>
    router.push(sectionId ? `/owner/menu/dish/new?section=${sectionId}` : '/owner/menu/dish/new');
  const editDish = (item: MenuItem) => router.push(`/owner/menu/dish/${item.id}`);
  const reorder = (dishes: MenuItem[], orderedIds: string[]) =>
    desk.reorderDishes.mutate({ dishes, orderedIds });

  const confirm = () => {
    if (!pending) return;
    if (pending.kind === 'item') desk.removeItem.mutate(pending.item.id);
    if (pending.kind === 'section') desk.removeSection.mutate(pending.section.id);
    if (pending.kind === 'soldOut') desk.setAll.mutate({ items: pending.items, available: false });
    setPending(null);
  };

  const body = {
    dishes: (
      <MenuListView
        wide={wide}
        sections={sections}
        dishes={all}
        currency={desk.currency}
        timeZone={desk.timeZone}
        busy={desk.setAll.isPending || desk.setPrices.isPending}
        onAddDish={addDish}
        onEditDish={editDish}
        onToggleDish={(item) => desk.toggle.mutate(item)}
        onNewSection={() => setEditingSection(null)}
        onAllOff={(items) => setPending({ kind: 'soldOut', items })}
        onAllOn={(items) => desk.setAll.mutate({ items, available: true })}
        onPrices={setPricing}
        onReorder={reorder}
      />
    ),
    sections: (
      <View style={styles.stack}>
        <SectionsList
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
        <Text variant="caption" style={{ color: theme.muted }}>
          {t('ownerMenu.orderHint')}
        </Text>
      </View>
    ),
    addOns: (
      <AddOnsTab library={desk.menu.data?.modifierGroups ?? []} dishes={all} onOpen={setAddOn} />
    ),
    preview: (
      <View style={styles.stack}>
        <Segmented
          label={t('ownerMenu.live.mode')}
          value={audience}
          onChange={setAudience}
          options={[
            { id: 'online', label: t('ownerMenu.live.online') },
            { id: 'walkin', label: t('ownerMenu.live.walkIn') },
          ]}
        />
        {desk.venue.data ? (
          <LiveMenu
            audience={audience}
            stacked={false}
            venue={desk.venue.data}
            sections={sections}
            dishes={all}
            onEditDish={editDish}
            onAddDish={addDish}
            onEditSection={setEditingSection}
            onReorder={reorder}
          />
        ) : null}
      </View>
    ),
  } satisfies Record<Tab, React.ReactNode>;

  return (
    <OwnerPage
      width="wide"
      crumb={t('owner.menu')}
      // Wide: "Menu › Dishes". Phones show the page's name; the tabs say which part is open.
      title={wide ? t(`ownerMenu.tabs.${tab}`) : t('owner.menu')}
      tabs={
        <PageTabs
          label={t('owner.menu')}
          value={tab}
          onChange={setTab}
          tabs={TABS.map((id) => ({ id, label: t(`ownerMenu.tabs.${id}`) }))}
        />
      }
      // Phones: Add dish is the + by the title. Wide screens have it in the toolbar row.
      action={
        !wide && tab === 'dishes' ? (
          <HeaderAdd
            label={t('ownerMenu.addDish')}
            onPress={() => addDish()}
            disabled={sections.length === 0}
          />
        ) : undefined
      }
    >
      <DeskWait
        loading={desk.menu.isPending || desk.venue.isPending}
        error={desk.menu.isError || desk.venue.isError}
        onRetry={() => void desk.menu.refetch()}
      >
        {body[tab]}
      </DeskWait>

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
      {addOn && desk.venue.data ? (
        <AddOnGroupSheet
          key={addOn.group.id}
          start={addOn}
          venueId={venueId}
          slug={desk.venue.data.slug}
          onClose={() => setAddOn(null)}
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
  stack: { gap: tokens.space[4] },
});
