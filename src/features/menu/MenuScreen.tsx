import { useEffect, useRef, useState, type ReactNode } from 'react';
import {
  ScrollView,
  StyleSheet,
  View,
  useWindowDimensions,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { api } from '@/lib/api';
import { pesewas } from '@/lib/brand';
import { asGuestSees, isOnGuestMenu, quantityLimits, unitPrice } from '@/lib/dishRules';
import { menuStyleOf, sortDishes } from '@/lib/menuStyle';
import { hapticImpactLight } from '@/lib/haptics';
import { DEFAULT_CURRENCY } from '@/lib/money';
import { useCart } from '@/features/cart';
import { useOffers, useVenue } from '@/features/venue';
import { useNow } from '@/lib/useNow';
import { backTime } from '@/lib/snooze';
import { PageHeader } from '@/ui/PageHeader';
import { SafeScreen } from '@/ui/Screen';
import { Text } from '@/ui/Text';
import { ErrorState, LoadingState } from '@/ui/states';
import { OfflineNote } from '@/ui/OfflineNote';
import { tokens } from '@/theme/tokens';
import { useTheme } from '@/ui/theme';
import { DishDialog } from './DishDialog';
import { MostOrdered } from './MostOrdered';
import { PromoBanners } from './PromoBanners';
import { promoBanners } from './promoBanners';
import { PANEL_MAX, useStoreLayout } from './storeLayout';
import { MenuRowView } from './MenuRowView';
import { measureHeadings, type Measurable } from './headingPositions';
import { CategoryCircles } from './CategoryCircles';
import { canQuickAdd, searchItems } from '@/lib/dishLogic';
import { activeSection, mostOrderedRow, sectionsOnNow, soldOutLast } from './guestMenu';
import { MenuCartBar } from './MenuCartBar';
import { MenuControls } from './MenuControls';
import { menuRows } from './menuRows';
import { presetColumns, presetLook } from './menuPreset';
import { guestKeys } from '@/lib/queryKeys';
import { StoreNoticeBanner, useLiveNotices } from '@/features/notices';
import { canOrderHere, useAtTable } from '@/features/session';

/**
 * The guest menu (BUILD.md 5b.6): one scrolling page of the sections that are on now, each with
 * its heading, as a list (the default) or a grid of photo cards. The bar jumps to a section and
 * follows the one being read; search looks across every section. Sold-out dishes go last.
 *
 * Both guest menus (the table's and the online page) are laid out like a storefront, as Plato
 * separates its sections (Clarke, 30 Nov 2026): offer banners on the grey page, then Most ordered
 * in its own white panel, then the full menu in another, 32 px of grey between them. The table
 * menu's top bar is a back arrow and the venue's name; the online page brings its own.
 *
 * This is a normal scroll view, not FlashList. FlashList v2 asks the phone for the list's
 * size and then draws. On iPhone and Android that answer comes back as 0, so the menu never
 * appears. The browser answers straight away, which is why the same screen showed on the web only.
 */
/** The online page's search, which lives in its top bar. */
export type MenuSearch = { query: string; onQuery: (text: string) => void };

export function MenuScreen({
  slug,
  hero,
  topBar,
  footer,
  search,
}: {
  slug: string;
  hero?: ReactNode;
  /** A fixed top bar. Missing: the table menu's back arrow and venue name. */
  topBar?: ReactNode;
  footer?: ReactNode;
  /** Search held by the page, when its field lives in the top bar. */
  search?: MenuSearch;
}) {
  const { t } = useTranslation();
  const theme = useTheme();
  const router = useRouter();
  const { width } = useWindowDimensions();
  const menu = useQuery({ queryKey: guestKeys.menu(slug), queryFn: () => api.getMenu(slug) });
  const venue = useVenue(slug);
  const storeNotice = useLiveNotices(venue.data?.notices);
  const offers = useOffers(slug);
  // Once a minute is enough to drop an offer that has just ended.
  const now = useNow(60_000);
  const add = useCart((state) => state.add);
  // Browse only from the venue link when the venue takes no online orders.
  const canOrder = canOrderHere(useAtTable(slug), venue.data);
  // The section being read: picked from the bar, or followed while scrolling (scroll-spy).
  const [current, setCurrent] = useState<string | null>(null);
  // Where each section's heading sits in the list, so the bar can jump to it and follow it.
  const headingY = useRef(new Map<string, number>());
  // The headings themselves and the top of the content, to measure them again (headingPositions).
  const headingNodes = useRef(new Map<string, Measurable>());
  const contentTop = useRef<Measurable | null>(null);
  // The height of the sticky section bar, which a jump must land below.
  const [barHeight, setBarHeight] = useState(0);
  // After a tap on the bar, the picked section stays chosen while the list scrolls to it.
  const jumpingUntil = useRef(0);
  const [ownQuery, setOwnQuery] = useState('');
  // The online page opens a dish over the menu instead of on a page of its own.
  const [dishOpen, setDishOpen] = useState<string | null>(null);
  const query = search?.query ?? ownQuery;
  const [searchOpen, setSearchOpen] = useState(false);
  const scrollRef = useRef<{
    scrollTo: (options: { y: number; animated?: boolean }) => void;
  } | null>(null);
  const layout = useStoreLayout();
  // Search typed in the top bar starts the results from the top.
  useEffect(() => {
    if (search) scrollRef.current?.scrollTo({ y: 0, animated: false });
  }, [search, search?.query]);

  if (menu.isLoading) return <LoadingState />;
  if (menu.isError || !menu.data) return <ErrorState onRetry={() => void menu.refetch()} />;

  const currency = venue.data?.currency ?? DEFAULT_CURRENCY;
  const style = menuStyleOf(venue.data?.menuStyle);
  // Every guest menu has the storefront panels and banners (Clarke, 30 Nov 2026).
  const store = true;
  // The owner's menu design (Branding > Menu) picks list or grid and how each dish looks. With
  // Studio plate, the online page shows photo cards and the table menu keeps the venue's list or
  // grid.
  const { view, look } = presetLook(style.preset, style.layout, Boolean(hero));
  // One page of the sections that are on now (a Brunch section only during brunch), food first.
  const sections = sectionsOnNow(menu.data.categories, new Date(now));
  const active =
    current && sections.some((c) => c.id === current) ? current : (sections[0]?.id ?? '');
  // Dishes guests can't order right now go last in their section.
  const visible = soldOutLast(
    sortDishes(asGuestSees(menu.data.items, now), style.itemSort).filter(
      (i) => isOnGuestMenu(i) && sections.some((c) => c.id === i.categoryId),
    ),
  );
  const searching = query.trim().length > 0;
  // Searching looks across every section; otherwise the whole menu, section by section.
  const shown = searching ? searchItems(visible, query) : visible;
  // Offers are banners at the top of both guest menus (Clarke, 30 Nov 2026).
  const banners = store && !searching ? promoBanners(visible, offers.data?.items ?? [], now) : [];
  const popular = searching ? [] : mostOrderedRow(menu.data.mostOrderedIds, visible);
  const columns = presetColumns(style.preset, width, store);
  const rows = menuRows(shown, sections, { grouped: !searching, view, columns });
  const timeZone = venue.data?.hours?.timezone ?? 'Africa/Accra';
  // "Back at 17:00" for a dish that is sold out for a while and comes back by itself.
  const back = (item: (typeof shown)[number]) =>
    item.available ? null : backTime(item.snoozedUntil, now, timeZone);

  const quickAdd = (item: (typeof shown)[number]) => {
    void hapticImpactLight();
    add(slug, {
      menuItemId: item.id,
      name: item.name.en,
      // Some dishes are sold in twos or more; start at the owner's minimum.
      quantity: quantityLimits(item).min,
      unitPricePesewas: pesewas(unitPrice(item)),
      modifierPesewas: pesewas(0),
      modifierOptionIds: [],
    });
  };
  const open = (id: string) => (store ? setDishOpen(id) : router.push(`/${slug}/menu/${id}`));

  // A shorter section would otherwise leave you scrolled into blank space.
  const jumpTop = () => {
    scrollRef.current?.scrollTo({ y: 0, animated: false });
  };
  // The bar is pinned inside the list, so a jump lands just below it.
  const barOffset = barHeight;
  // Measure the headings again, then keep what was found for the jump and the scroll-spy.
  const remeasure = async () => {
    if (!contentTop.current) return;
    const found = await measureHeadings(contentTop.current, headingNodes.current);
    found.forEach((y, id) => headingY.current.set(id, y));
  };
  const jumpTo = (id: string) => {
    setCurrent(id);
    jumpingUntil.current = Date.now() + JUMP_MS;
    void remeasure().then(() => {
      const y = headingY.current.get(id);
      if (y !== undefined)
        scrollRef.current?.scrollTo({ y: Math.max(0, y - barOffset), animated: true });
    });
  };
  // A tab for every section with something in it: an empty one would jump nowhere.
  const tabSections = sections.filter((c) => visible.some((d) => d.categoryId === c.id));
  const onQuery = (text: string) => {
    (search?.onQuery ?? setOwnQuery)(text);
    jumpTop();
  };
  const controls = (
    <MenuControls
      query={query}
      onQuery={onQuery}
      searchOpen={searchOpen}
      onSearchOpen={setSearchOpen}
      sections={tabSections}
      active={active}
      onSection={jumpTo}
      allTab={false}
      chips={store}
      // Search sits in the online page's top bar; the table menu keeps it in this bar.
      hideSearch={Boolean(search)}
      background={theme.white}
    />
  );
  // Each part sits on its own white panel, centred on the grey page (Plato's separation).
  const panel = [styles.panel, { backgroundColor: theme.white }];
  const photos = visible.flatMap((d) => (d.photo ? [d.photo] : []));
  const listHeader = (
    <View style={styles.header}>
      <OfflineNote savedAt={menu.dataUpdatedAt} />
      <PromoBanners banners={banners} photos={photos} onOpen={open} />
      {popular.length > 0 ? (
        <View style={[panel, styles.box]}>
          <MostOrdered
            store={store}
            dishes={popular}
            currency={currency}
            onOpen={open}
            onAdd={(item) => (canOrder && canQuickAdd(item) ? () => quickAdd(item) : null)}
          />
        </View>
      ) : null}
      <View style={[panel, styles.boxTop]}>
        {searching ? (
          <Text variant="title" style={[styles.heading, styles.results]}>
            {t('menu.results', { count: shown.length })}
          </Text>
        ) : (
          <CategoryCircles
            sections={tabSections}
            photoOf={(id) => visible.find((d) => d.categoryId === id && d.photo)?.photo ?? null}
            count={visible.length}
            active={active}
            onSection={jumpTo}
          />
        )}
      </View>
    </View>
  );
  const dishes =
    rows.length > 0
      ? rows.map((row) => (
          <MenuRowView
            key={row.key}
            row={row}
            store={store}
            look={look}
            columns={columns}
            currency={currency}
            onOpen={open}
            addFor={(item) => (canOrder && canQuickAdd(item) ? () => quickAdd(item) : null)}
            backFor={back}
            onHeadingY={(id, y) => headingY.current.set(id, y)}
            onHeadingNode={(id, node) => {
              if (node) headingNodes.current.set(id, node);
              else headingNodes.current.delete(id);
            }}
            style={panel}
          />
        ))
      : [
          <Text key="empty" variant="body" style={[styles.empty, { color: theme.muted }, panel]}>
            {searching ? t('menu.noMatch') : t('menu.empty')}
          </Text>,
        ];

  const onScroll = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    const y = event.nativeEvent.contentOffset.y;
    // The bar follows the section being read: the last heading that has reached it. A short last
    // section can never reach the top, so at the very bottom the last section is the one.
    if (searching || Date.now() < jumpingUntil.current) return;
    const headings = [...headingY.current]
      .map(([id, at]) => ({ id, y: at }))
      .sort((a, b) => a.y - b.y);
    const { contentSize, layoutMeasurement } = event.nativeEvent;
    const atEnd = y + layoutMeasurement.height >= contentSize.height - tokens.space[1];
    const reading = atEnd
      ? (headings[headings.length - 1]?.id ?? null)
      : activeSection(headings, y + barOffset + tokens.space[2]);
    if (reading && reading !== active) setCurrent(reading);
  };

  return (
    <SafeScreen includeTop={!topBar} background={theme.bg}>
      {topBar ?? (
        // A table guest's menu: a back arrow and the venue's name, on white (design canvas).
        <View style={{ backgroundColor: theme.white }}>
          <PageHeader plain title={venue.data?.name ?? t('menu.title')} />
        </View>
      )}
      {storeNotice.banner ? <StoreNoticeBanner notice={storeNotice.banner} /> : null}
      <ScrollView
        ref={(node) => {
          // The scroll view's own type is the native instance. Keep only the call we use.
          scrollRef.current = node ? { scrollTo: (options) => node.scrollTo(options) } : null;
        }}
        style={styles.fill}
        contentContainerStyle={{ paddingHorizontal: layout.gutter }}
        keyboardShouldPersistTaps="handled"
        nestedScrollEnabled
        scrollEventThrottle={16}
        onScroll={onScroll}
        // Child 0 is the banners and Most ordered. Child 1 is the section bar, which stays on top.
        stickyHeaderIndices={[1]}
      >
        <View
          key="header"
          collapsable={false}
          ref={(node) => {
            contentTop.current = node;
          }}
          // Banners and Most ordered load after the menu, pushing every heading down.
          onLayout={() => void remeasure()}
        >
          {/* Outside the spaced group, so an empty slot (no order to follow) adds no gap. */}
          {hero}
          {listHeader}
        </View>
        <View
          key="controls"
          collapsable={false}
          style={panel}
          onLayout={(event) => {
            const next = event.nativeEvent.layout.height;
            setBarHeight((height) => (height === next ? height : next));
          }}
        >
          {controls}
        </View>
        {dishes}
        <View key="panel-end" style={[panel, styles.boxEnd]} />
        <View key="footer" style={{ marginHorizontal: -layout.gutter }}>
          {footer ?? <View style={styles.tail} />}
        </View>
      </ScrollView>
      {canOrder ? <MenuCartBar slug={slug} currency={currency} /> : null}
      <DishDialog slug={slug} itemId={dishOpen} onClose={() => setDishOpen(null)} />
    </SafeScreen>
  );
}

// Plato's section seam: 8 px corners and 32 px of grey between panels (orderplato.com, 30 Nov 2026).
const SEAM = 8;
const GAP = 32;
// Long enough for the jump to a section to finish before the bar follows the scroll again.
const JUMP_MS = 800;

const styles = StyleSheet.create({
  fill: { flex: 1 },
  // A white panel: centred, never wider than PANEL_MAX. Plato's measure: 8 px corners, 32 px of
  // grey between panels, panels edge to edge on phones.
  panel: { width: '100%', maxWidth: PANEL_MAX, alignSelf: 'center' },
  box: { borderRadius: SEAM, paddingBottom: tokens.space[6] },
  boxTop: { borderTopLeftRadius: SEAM, borderTopRightRadius: SEAM },
  boxEnd: {
    height: tokens.space[6],
    borderBottomLeftRadius: SEAM,
    borderBottomRightRadius: SEAM,
    marginBottom: GAP,
  },
  results: { paddingTop: tokens.space[6] },
  // Room under the last panel on the table menu, clear of the basket bar.
  tail: { height: 96 },
  header: { gap: GAP, paddingTop: tokens.space[4] },
  heading: {
    paddingHorizontal: tokens.grid.mobile.margin,
    paddingTop: tokens.space[2],
    marginBottom: tokens.space[3],
  },
  empty: {
    paddingHorizontal: tokens.grid.mobile.margin,
    paddingTop: tokens.space[3],
    textAlign: 'center',
  },
});
