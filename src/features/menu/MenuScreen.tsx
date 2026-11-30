import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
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
import { SpecialOffers } from './SpecialOffers';
import { DishDialog } from './DishDialog';
import { MostOrdered } from './MostOrdered';
import { PromoBanners } from './PromoBanners';
import { promoBanners } from './promoBanners';
import { PANEL_MAX, useStoreLayout } from './storeLayout';
import { MenuRowView } from './MenuRowView';
import { CategoryCircles } from './CategoryCircles';
import { specialOffers } from './specialOffers';
import { canQuickAdd, searchItems } from '@/lib/dishLogic';
import {
  activeSection,
  menuColumns,
  mostOrderedRow,
  sectionsOnNow,
  soldOutLast,
} from './guestMenu';
import { MenuCartBar } from './MenuCartBar';
import { MenuControls, type MenuView } from './MenuControls';
import { menuRows } from './menuRows';
import { guestKeys } from '@/lib/queryKeys';
import { StoreNoticeBanner, useLiveNotices } from '@/features/notices';
import { canOrderHere, useAtTable } from '@/features/session';

/**
 * The guest menu (BUILD.md 5b.6): one scrolling page of the sections that are on now, each with
 * its heading, as a list (the default) or a grid of photo cards. The bar jumps to a section and
 * follows the one being read; search looks across every section. Sold-out dishes go last.
 *
 * With a `hero` (the online-ordering page), the banner scrolls away and the tab bar stays.
 * Without one (a table guest's Menu page), there's a header with a back button.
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
  /** The online page's fixed top bar. */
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
  // Online menu: the height of the sticky bar, which a jump must land below.
  const [barHeight, setBarHeight] = useState(0);
  // After a tap on the bar, the picked section stays chosen while the list scrolls to it.
  const jumpingUntil = useRef(0);
  const [ownQuery, setOwnQuery] = useState('');
  // The online page opens a dish over the menu instead of on a page of its own.
  const [dishOpen, setDishOpen] = useState<string | null>(null);
  const query = search?.query ?? ownQuery;
  const [searchOpen, setSearchOpen] = useState(false);
  // True once the banner block has scrolled off and the tab bar is held at the top.
  const [pastHero, setPastHero] = useState(false);
  const [heroHeight, setHeroHeight] = useState(0);
  const scrollRef = useRef<{
    scrollTo: (options: { y: number; animated?: boolean }) => void;
  } | null>(null);
  const insets = useSafeAreaInsets();
  const pinnedAt = insets.top + NAME_STRIP;
  const layout = useStoreLayout();
  // Search typed in the top bar starts the results from the top.
  useEffect(() => {
    if (search) scrollRef.current?.scrollTo({ y: 0, animated: false });
  }, [search, search?.query]);

  if (menu.isLoading) return <LoadingState />;
  if (menu.isError || !menu.data) return <ErrorState onRetry={() => void menu.refetch()} />;

  const currency = venue.data?.currency ?? DEFAULT_CURRENCY;
  const style = menuStyleOf(venue.data?.menuStyle);
  // List or photo grid is the venue's choice (Customise > menu style), not the guest's.
  // The online page (with a hero) is laid out like a storefront: square photo cards in a grid
  // (Clarke, 2026-11-30). The table menu keeps the venue's own list or grid.
  const store = Boolean(hero);
  const view: MenuView = store ? 'grid' : style.layout;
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
  // The online page shows offers as banners at the top; the table menu keeps the offers row.
  const deals = searching || store ? [] : specialOffers(visible, offers.data?.items ?? [], now);
  const banners = store && !searching ? promoBanners(visible, offers.data?.items ?? [], now) : [];
  const popular = searching ? [] : mostOrderedRow(menu.data.mostOrderedIds, visible);
  const columns = menuColumns(width, store);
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
    setPastHero(false);
  };
  // On the online menu the bar is pinned inside the list, so a jump lands just below it.
  const barOffset = hero ? barHeight : 0;
  const jumpTo = (id: string) => {
    setCurrent(id);
    jumpingUntil.current = Date.now() + JUMP_MS;
    const y = headingY.current.get(id);
    if (y !== undefined)
      scrollRef.current?.scrollTo({ y: Math.max(0, y - barOffset), animated: true });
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
      hideSearch={store}
      background={theme.white}
    />
  );
  const listHeader = (
    <View style={styles.header}>
      <OfflineNote savedAt={menu.dataUpdatedAt} />
      <PromoBanners banners={banners} onOpen={open} />
      <MostOrdered
        store={store}
        dishes={popular}
        currency={currency}
        onOpen={open}
        onAdd={(item) => (canOrder && canQuickAdd(item) ? () => quickAdd(item) : null)}
      />
      <SpecialOffers
        store={store}
        offers={deals}
        currency={currency}
        onOpen={open}
        onAdd={(deal) => (canOrder && canQuickAdd(deal.item) ? () => quickAdd(deal.item) : null)}
      />
      {store && !searching ? (
        <CategoryCircles
          sections={tabSections}
          photoOf={(id) => visible.find((d) => d.categoryId === id && d.photo)?.photo ?? null}
          count={visible.length}
          active={active}
          onSection={jumpTo}
        />
      ) : null}
      {searching ? (
        <Text variant="title" style={styles.heading}>
          {t('menu.results', { count: shown.length })}
        </Text>
      ) : null}
    </View>
  );

  // The online page: each block sits on one white panel, centred on the grey page (design canvas).
  const panel = store ? [styles.panel, { backgroundColor: theme.white }] : null;
  const dishes =
    rows.length > 0
      ? rows.map((row) => (
          <MenuRowView
            key={row.key}
            row={row}
            store={store}
            columns={columns}
            currency={currency}
            onOpen={open}
            addFor={(item) => (canOrder && canQuickAdd(item) ? () => quickAdd(item) : null)}
            backFor={back}
            onHeadingY={(id, y) => headingY.current.set(id, y)}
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
    if (hero && !store) {
      const stuck = heroHeight > 0 && y >= heroHeight;
      setPastHero((on) => (on === stuck ? on : stuck));
    }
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
    <SafeScreen includeTop={!hero} background={store ? theme.bg : theme.white}>
      {topBar}
      {/* A table guest's menu: a back arrow and the venue's name, on white (design canvas). */}
      {hero ? null : <PageHeader plain title={venue.data?.name ?? t('menu.title')} />}
      {storeNotice.banner ? <StoreNoticeBanner notice={storeNotice.banner} /> : null}
      {hero ? null : controls}
      <ScrollView
        ref={(node) => {
          // The scroll view's own type is the native instance. Keep only the call we use.
          scrollRef.current = node ? { scrollTo: (options) => node.scrollTo(options) } : null;
        }}
        style={styles.fill}
        contentContainerStyle={[
          hero ? styles.scrollHero : styles.scroll,
          store && { paddingHorizontal: layout.gutter, paddingBottom: 0 },
        ]}
        keyboardShouldPersistTaps="handled"
        nestedScrollEnabled
        scrollEventThrottle={16}
        onScroll={onScroll}
        // Child 0 is the banner block. Child 1 is the tab bar, so it stays under the venue name.
        stickyHeaderIndices={hero ? [1] : undefined}
      >
        {hero ? (
          <View
            key="hero"
            collapsable={false}
            style={[panel, store && styles.panelTop, store && layout.wide && styles.panelTopWide]}
            onLayout={(event) => {
              const next = event.nativeEvent.layout.height;
              setHeroHeight((height) => (height === next ? height : next));
            }}
          >
            {hero}
            {listHeader}
          </View>
        ) : (
          <View key="header">{listHeader}</View>
        )}
        {hero ? (
          <View
            key="controls"
            collapsable={false}
            style={[{ backgroundColor: theme.white }, panel]}
            onLayout={(event) => {
              const next = event.nativeEvent.layout.height;
              setBarHeight((height) => (height === next ? height : next));
            }}
          >
            {pastHero ? (
              <View style={[styles.nameInBar, { height: pinnedAt, paddingTop: insets.top }]}>
                <Text variant="title" numberOfLines={1} accessibilityRole="header">
                  {venue.data?.name ?? ''}
                </Text>
              </View>
            ) : null}
            {controls}
          </View>
        ) : null}
        {dishes}
        {store ? (
          <View
            key="panel-end"
            style={[panel, styles.panelEnd, layout.wide && styles.panelEndWide]}
          />
        ) : null}
        {footer ? (
          <View key="footer" style={{ marginHorizontal: -layout.gutter }}>
            {footer}
          </View>
        ) : null}
      </ScrollView>
      {canOrder ? <MenuCartBar slug={slug} currency={currency} /> : null}
      {store ? (
        <DishDialog slug={slug} itemId={dishOpen} onClose={() => setDishOpen(null)} />
      ) : null}
    </SafeScreen>
  );
}

// The slim strip with the venue's name that the tab bar stops under once the banner has gone.
const NAME_STRIP = 44;
// Long enough for the jump to a section to finish before the bar follows the scroll again.
const JUMP_MS = 800;

const styles = StyleSheet.create({
  fill: { flex: 1 },
  scroll: { paddingBottom: 120, paddingTop: tokens.space[3] },
  scrollHero: { paddingBottom: 120 },
  // The online page's white panel: centred, never wider than PANEL_MAX, rounded on desktop.
  panel: { width: '100%', maxWidth: PANEL_MAX, alignSelf: 'center' },
  panelTop: { borderTopLeftRadius: 16, borderTopRightRadius: 16, marginTop: tokens.space[3] },
  panelTopWide: { marginTop: tokens.space[4] },
  panelEnd: { height: tokens.space[6] },
  panelEndWide: {
    borderBottomLeftRadius: 16,
    borderBottomRightRadius: 16,
    marginBottom: tokens.space[8],
  },
  nameInBar: {
    justifyContent: 'center',
    paddingHorizontal: tokens.grid.mobile.margin,
  },
  header: { gap: tokens.space[3] },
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
