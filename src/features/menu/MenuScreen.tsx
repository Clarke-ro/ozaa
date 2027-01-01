import { useEffect, useRef, useState, type ReactNode } from 'react';
import {
  Pressable,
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
import Search from 'lucide-react-native/icons/search';
import X from 'lucide-react-native/icons/x';
import { api } from '@/lib/api';
import { pesewas } from '@/lib/brand';
import { asGuestSees, isOnGuestMenu, quantityLimits, unitPrice } from '@/lib/dishRules';
import { env } from '@/lib/env';
import { menuStyleOf, sortDishes } from '@/lib/menuStyle';
import { hapticImpactLight } from '@/lib/haptics';
import { DEFAULT_CURRENCY } from '@/lib/money';
import { useCart } from '@/features/cart';
import { shareVenueLink, useOffers, useVenue } from '@/features/venue';
import { useNow } from '@/lib/useNow';
import { backTime } from '@/lib/snooze';
import { SafeScreen } from '@/ui/Screen';
import { Text } from '@/ui/Text';
import { TextField } from '@/ui/TextField';
import { ErrorState, LoadingState } from '@/ui/states';
import { OfflineNote } from '@/ui/OfflineNote';
import { tokens } from '@/theme/tokens';
import { ThemeProvider, guestFont, themeFromAccent, useTheme, type FontPair } from '@/ui/theme';
import { useFocusRing } from '@/ui/useFocusRing';
import { DishDialog } from './DishDialog';
import { MostOrdered } from './MostOrdered';
import { PromoBanners } from './PromoBanners';
import { promoBanners } from './promoBanners';
import { PANEL_MAX, useStoreLayout } from './storeLayout';
import { MenuRowView } from './MenuRowView';
import { measureHeadings, type Measurable } from './headingPositions';
import { canQuickAdd, searchItems } from '@/lib/dishLogic';
import { activeSection, mostOrderedRow, sectionsOnNow, soldOutLast } from './guestMenu';
import { MenuCartBar } from './MenuCartBar';
import { MenuControls } from './MenuControls';
import { MenuTemplateHeader } from './MenuTemplateHeader';
import { menuRows } from './menuRows';
import { presetLayout } from './menuPreset';
import { guestKeys } from '@/lib/queryKeys';
import { StoreNoticeBanner, useLiveNotices } from '@/features/notices';
import { canOrderHere, guestHomeHref, useAtTable, useGuestSession } from '@/features/session';

/** The online page's search, which lives in its top bar. */
export type MenuSearch = { query: string; onQuery: (text: string) => void };

/**
 * The guest menu used by both selling channels: Website Menu (`/:venue`) and Table Menu
 * (`/:venue/menu`, reached from Table QR's first list page). Renders the venue's chosen template
 * (Photo Grid, Clean List, Classic Sheet, or Signature Card) in a mobile-first column across
 * phones and desktop browsers.
 */
export function MenuScreen({
  slug,
  hero,
  topBar,
  footer,
  search,
}: {
  slug: string;
  hero?: ReactNode;
  /** Fixed online top bar. Missing on the Table Menu, which renders the template header with Back. */
  topBar?: ReactNode;
  footer?: ReactNode;
  /** Search held by the online page when its field lives in the top bar. */
  search?: MenuSearch;
}) {
  const { t } = useTranslation();
  const baseTheme = useTheme();
  const router = useRouter();
  const { width } = useWindowDimensions();
  const { ring, focusProps } = useFocusRing();
  const menu = useQuery({ queryKey: guestKeys.menu(slug), queryFn: () => api.getMenu(slug) });
  const venue = useVenue(slug);
  const storeNotice = useLiveNotices(venue.data?.notices);
  const offers = useOffers(slug);
  const now = useNow(60_000);
  const add = useCart((state) => state.add);
  const canOrder = canOrderHere(useAtTable(slug), venue.data);
  const sessionSlug = useGuestSession((state) => state.slug);
  const sessionTable = useGuestSession((state) => state.tableCode);
  const tableCode = !topBar && sessionSlug === slug ? sessionTable : null;

  // Guests can flip light/dark mode locally from the template header icon.
  const [schemeOverride, setSchemeOverride] = useState<'light' | 'dark' | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);
  const [current, setCurrent] = useState<string | null>(null);
  const headingY = useRef(new Map<string, number>());
  const headingNodes = useRef(new Map<string, Measurable>());
  const contentTop = useRef<Measurable | null>(null);
  const [barHeight, setBarHeight] = useState(0);
  const jumpingUntil = useRef(0);
  const [ownQuery, setOwnQuery] = useState('');
  const [dishOpen, setDishOpen] = useState<string | null>(null);
  const query = search?.query ?? ownQuery;
  const [searchOpen, setSearchOpen] = useState(false);
  const scrollRef = useRef<{
    scrollTo: (options: { y: number; animated?: boolean }) => void;
  } | null>(null);
  const layout = useStoreLayout();

  useEffect(() => {
    if (search) scrollRef.current?.scrollTo({ y: 0, animated: false });
  }, [search, search?.query]);

  useEffect(() => {
    if (!copiedLink) return;
    const timer = setTimeout(() => setCopiedLink(false), 2200);
    return () => clearTimeout(timer);
  }, [copiedLink]);

  if (menu.isLoading || venue.isLoading) return <LoadingState />;
  if (menu.isError || !menu.data) {
    return (
      <ErrorState
        title={!topBar ? t('menu.title') : undefined}
        fallback={!topBar ? guestHomeHref(slug, tableCode) : undefined}
        onRetry={() => void menu.refetch()}
      />
    );
  }

  const font = venue.data?.theme.fontPair;
  const fontPair: FontPair =
    font === 'serif' || font === 'bold' || font === 'cravins' ? font : 'cravins';
  const theme = schemeOverride
    ? themeFromAccent(venue.data?.theme.accent, fontPair, schemeOverride)
    : baseTheme;
  const toggleTheme = () =>
    setSchemeOverride((prev) => ((prev ?? baseTheme.scheme) === 'dark' ? 'light' : 'dark'));

  const currency = venue.data?.currency ?? DEFAULT_CURRENCY;
  const style = menuStyleOf(venue.data?.menuStyle);
  const store = true;
  const { view, look, columns, spec } = presetLayout(
    style.preset,
    width,
    store,
    venue.data?.menuStyle?.layout,
  );
  const templateBg = spec.tintPage && theme.scheme === 'light' ? theme.tint : theme.bg;
  const surfaceBg = spec.tintPage && theme.scheme === 'light' ? theme.tint : theme.white;

  const sections = sectionsOnNow(menu.data.categories, new Date(now));
  const active =
    current && sections.some((c) => c.id === current) ? current : (sections[0]?.id ?? '');
  const visible = soldOutLast(
    sortDishes(asGuestSees(menu.data.items, now), style.itemSort).filter(
      (i) => isOnGuestMenu(i) && sections.some((c) => c.id === i.categoryId),
    ),
  );
  const searching = query.trim().length > 0;
  const shown = searching ? searchItems(visible, query) : visible;
  const banners = store && !searching ? promoBanners(visible, offers.data?.items ?? [], now) : [];
  const popular = searching ? [] : mostOrderedRow(menu.data.mostOrderedIds, visible);
  const rows = menuRows(shown, sections, { grouped: !searching, view, columns });
  const timeZone = venue.data?.hours?.timezone ?? 'Africa/Accra';
  const back = (item: (typeof shown)[number]) =>
    item.available ? null : backTime(item.snoozedUntil, now, timeZone);

  const quickAdd = (item: (typeof shown)[number]) => {
    void hapticImpactLight();
    add(slug, {
      menuItemId: item.id,
      name: item.name.en,
      quantity: quantityLimits(item).min,
      unitPricePesewas: pesewas(unitPrice(item)),
      modifierPesewas: pesewas(0),
      modifierOptionIds: [],
    });
  };
  const open = (id: string) => setDishOpen(id);

  const goBack = () => {
    if (router.canGoBack()) router.back();
    else router.replace(guestHomeHref(slug, tableCode));
  };

  const shareMenu = () => {
    const origin = globalThis.location?.origin;
    const base =
      typeof origin === 'string' && origin.startsWith('http') ? origin : env.EXPO_PUBLIC_SITE_URL;
    void shareVenueLink(`${base}/${slug}`, venue.data?.name ?? slug).then((outcome) => {
      if (outcome === 'copied') setCopiedLink(true);
    });
  };

  const jumpTop = () => scrollRef.current?.scrollTo({ y: 0, animated: false });
  const barOffset = barHeight;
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
  const tabSections = sections.filter((c) => visible.some((d) => d.categoryId === c.id));
  const onQuery = (text: string) => {
    (search?.onQuery ?? setOwnQuery)(text);
    jumpTop();
  };

  const panel = [styles.panel, { backgroundColor: surfaceBg }];
  const photos = visible.flatMap((d) => (d.photo ? [d.photo] : []));
  const controls = (
    <MenuControls
      query={query}
      onQuery={onQuery}
      searchOpen={false}
      onSearchOpen={setSearchOpen}
      sections={tabSections}
      active={active}
      onSection={jumpTo}
      allTab={false}
      chips
      chipStyle={spec.chipStyle}
      hideSearch={Boolean(search) || Boolean(venue.data)}
      background={surfaceBg}
    />
  );

  const listHeader = (
    <View style={styles.header}>
      <OfflineNote savedAt={menu.dataUpdatedAt} />
      <PromoBanners banners={banners} photos={photos} onOpen={open} />
      {popular.length > 0 ? (
        <View style={[styles.panel, styles.box, { backgroundColor: theme.white }]}>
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
        <Text variant="title" accessibilityRole="header" style={[styles.heading, styles.results]}>
          {searching ? t('menu.results', { count: shown.length }) : t('menu.fullMenu')}
        </Text>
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
    <ThemeProvider theme={theme}>
      <SafeScreen includeTop={!topBar} background={templateBg}>
        {topBar}
        {storeNotice.banner ? <StoreNoticeBanner notice={storeNotice.banner} /> : null}
        {copiedLink ? (
          <View
            accessibilityLiveRegion="polite"
            style={[styles.copiedBanner, { backgroundColor: theme.fill }]}
          >
            <Text variant="caption" style={{ color: theme.onFill, fontFamily: guestFont.strong }}>
              {t('home.linkCopied')}
            </Text>
          </View>
        ) : null}
        {searchOpen && !search ? (
          <View
            style={[
              styles.searchBarWrap,
              { backgroundColor: theme.surface, borderBottomColor: theme.line },
            ]}
          >
            <View style={[styles.searchBar, { backgroundColor: theme.wash }, ring]}>
              <Search size={18} color={theme.muted} />
              <TextField
                inBox
                {...focusProps}
                value={query}
                onChangeText={onQuery}
                placeholder={t('menu.searchHint')}
                placeholderTextColor={theme.meta}
                accessibilityLabel={t('menu.search')}
                returnKeyType="search"
                autoFocus
                style={[styles.searchInput, { color: theme.text }]}
              />
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t('menu.closeSearch')}
                onPress={() => {
                  onQuery('');
                  setSearchOpen(false);
                }}
                hitSlop={tokens.space[2]}
              >
                <X size={18} color={theme.muted} />
              </Pressable>
            </View>
          </View>
        ) : null}
        <ScrollView
          ref={(node) => {
            scrollRef.current = node ? { scrollTo: (options) => node.scrollTo(options) } : null;
          }}
          style={styles.fill}
          contentContainerStyle={{ paddingHorizontal: layout.gutter }}
          keyboardShouldPersistTaps="handled"
          nestedScrollEnabled
          scrollEventThrottle={16}
          onScroll={onScroll}
          stickyHeaderIndices={[1]}
        >
          <View
            key="header"
            collapsable={false}
            ref={(node) => {
              contentTop.current = node;
            }}
            onLayout={() => void remeasure()}
          >
            {hero}
            {venue.data ? (
              <View style={[styles.panel, styles.templateHead, { backgroundColor: surfaceBg }]}>
                <MenuTemplateHeader
                  venue={venue.data}
                  preset={style.preset}
                  tableCode={tableCode}
                  wide={false}
                  pageBg={surfaceBg}
                  onBack={!topBar ? goBack : undefined}
                  onInfo={topBar ? () => router.push(`/${slug}/about`) : undefined}
                  onSearch={!search ? () => setSearchOpen((openNow) => !openNow) : undefined}
                  onShare={shareMenu}
                  onToggleTheme={toggleTheme}
                />
              </View>
            ) : null}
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
    </ThemeProvider>
  );
}

const SEAM = 12;
const GAP = 24;
const JUMP_MS = 800;

const styles = StyleSheet.create({
  fill: { flex: 1 },
  panel: { width: '100%', maxWidth: PANEL_MAX, alignSelf: 'center' },
  templateHead: { borderRadius: SEAM, overflow: 'hidden' },
  box: { borderRadius: SEAM, paddingBottom: tokens.space[6] },
  boxTop: { borderTopLeftRadius: SEAM, borderTopRightRadius: SEAM },
  boxEnd: {
    height: tokens.space[6],
    borderBottomLeftRadius: SEAM,
    borderBottomRightRadius: SEAM,
    marginBottom: GAP,
  },
  results: { paddingTop: tokens.space[6] },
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
  searchBarWrap: {
    paddingHorizontal: tokens.grid.mobile.margin,
    paddingVertical: tokens.space[2],
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  searchBar: {
    width: '100%',
    maxWidth: PANEL_MAX,
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    gap: tokens.space[2],
    minHeight: tokens.touchTarget,
    paddingHorizontal: tokens.space[3],
    borderRadius: tokens.radius.md,
  },
  searchInput: {
    flex: 1,
    minHeight: tokens.touchTarget,
    fontFamily: guestFont.regular,
    fontSize: tokens.type.body.size,
  },
  copiedBanner: {
    alignSelf: 'center',
    marginTop: tokens.space[2],
    paddingHorizontal: tokens.space[4],
    paddingVertical: tokens.space[2],
    borderRadius: tokens.radius.full,
  },
});
