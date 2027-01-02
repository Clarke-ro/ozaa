import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { ChefHat, ClipboardList, History } from 'lucide-react-native';
import { useOwnerSession } from '@/features/session';
import { DEFAULT_CURRENCY } from '@/lib/money';
import { STATUS_TONES } from '@/theme/palette';
import { tokens } from '@/theme/tokens';
import { PressableScale } from '@/ui/PressableScale';
import { Text } from '@/ui/Text';
import { useTheme } from '@/ui/theme';
import { useOwnerLayout } from '../../chrome/layout';
import { DeskWait, OwnerPage } from '../../chrome/OwnerPage';
import { BOARD_COLUMNS, filterCounts, inFilter, type BoardColumn } from '../../desk/orderBoard';
import { ORDER_RANGES, type OrderRange } from '../../desk/orderRange';
import { CardGrid, EmptyCard, HeaderAdd, PeriodSelect, SearchBox } from '../../kit';
import { ChannelFilterBar } from './ChannelFilterBar';
import { CreateOrderSheet } from './CreateOrderSheet';
import { OrderHistory } from './history/OrderHistory';
import { filterLiveOrders, type LiveChannelFilter } from './liveOrderFilter';
import { COLUMN_TONE, OrderBoard } from './OrderBoard';
import { orderPlace } from './orderPlace';
import { useOrderDesk } from './useOrderDesk';

// Only a safety net while the venue loads; every venue has a zone in its opening hours.
const FALLBACK_ZONE = 'Africa/Accra';

/**
 * The counter's unified multi-channel inbox.
 * Live mode: Search bar, History card, Kitchen display card, and Create order sit cleanly in the
 * header. Wide screens skip the redundant stage tab bar and show New, In the kitchen, and Ready
 * directly under a crisp channel filter row; phones get a compact 3-stage switcher.
 * History mode: switches cleanly to OrderHistory with its PeriodSelect in the header.
 */
export function OrdersScreen() {
  const theme = useTheme();
  const { t } = useTranslation();
  const { wide } = useOwnerLayout();
  const [view, setView] = useState<'live' | 'history'>('live');
  const [mobileStage, setMobileStage] = useState<BoardColumn>('new');
  const [channel, setChannel] = useState<LiveChannelFilter>('all');
  const [query, setQuery] = useState('');
  const [range, setRange] = useState<OrderRange>('today');
  const [creating, setCreating] = useState(false);

  const desk = useOrderDesk(view === 'history' ? range : 'today', !wide);
  const venue = desk.venue.data;
  const router = useRouter();
  const role = useOwnerSession((state) => state.role);
  const mayCook = role === 'owner' || role === 'manager';

  const all = desk.orders.data?.items ?? [];
  const openOrders = all
    .filter((o) => inFilter(o.status, 'open'))
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  const liveFiltered = filterLiveOrders(
    openOrders,
    channel,
    query,
    (order) => orderPlace(order, t).where,
  );
  const counts = filterCounts(liveFiltered);
  const mobileShown = liveFiltered.filter((o) => inFilter(o.status, mobileStage));

  if (view === 'history') {
    return (
      <OwnerPage
        title={t('ownerOrders.tabs.history')}
        width="wide"
        back={{ label: t('owner.orders'), onPress: () => setView('live') }}
        tools={
          <PeriodSelect<OrderRange>
            label={t('ownerOrders.range.label')}
            value={range}
            onChange={setRange}
            options={ORDER_RANGES.map((id) => ({ id, label: t(`ownerOrders.range.${id}`) }))}
          />
        }
      >
        <OrderHistory
          range={range}
          wide={wide}
          currency={venue?.currency ?? DEFAULT_CURRENCY}
          timeZone={venue?.hours.timezone ?? FALLBACK_ZONE}
        />
      </OwnerPage>
    );
  }

  return (
    <OwnerPage
      title={t('owner.orders')}
      width="wide"
      tools={
        <View style={[styles.tools, !wide && styles.toolsPhone]}>
          <View style={wide ? styles.searchWide : styles.searchPhone}>
            <SearchBox value={query} onChange={setQuery} label={t('ownerOrders.searchLive')} />
          </View>
          <View style={styles.headerCards}>
            <PressableScale
              accessibilityRole="button"
              accessibilityLabel={t('ownerOrders.tabs.history')}
              onPress={() => setView('history')}
              style={({ pressed }) => [
                styles.headerCard,
                {
                  backgroundColor: pressed ? theme.wash : theme.surface,
                  borderColor: theme.line,
                },
              ]}
            >
              <History size={16} color={theme.muted} strokeWidth={2} />
              <Text
                style={[
                  styles.headerCardText,
                  { color: theme.text, fontFamily: theme.fonts.strong },
                ]}
              >
                {t('ownerOrders.tabs.history')}
              </Text>
            </PressableScale>
            {mayCook ? (
              <PressableScale
                accessibilityRole="button"
                accessibilityLabel={t('ownerOrders.kitchenDisplay')}
                onPress={() => router.push('/owner/kitchen')}
                style={({ pressed }) => [
                  styles.headerCard,
                  {
                    backgroundColor: pressed ? theme.wash : theme.surface,
                    borderColor: theme.line,
                  },
                ]}
              >
                <ChefHat size={16} color={theme.muted} strokeWidth={2} />
                <Text
                  style={[
                    styles.headerCardText,
                    { color: theme.text, fontFamily: theme.fonts.strong },
                  ]}
                >
                  {t('ownerOrders.kitchenDisplay')}
                </Text>
              </PressableScale>
            ) : null}
          </View>
        </View>
      }
      action={
        desk.canCreate && venue ? (
          <HeaderAdd label={t('ownerOrders.create.open')} onPress={() => setCreating(true)} />
        ) : undefined
      }
    >
      <View style={styles.body}>
        <ChannelFilterBar value={channel} onChange={setChannel} />

        {!wide ? (
          <View style={styles.mobileStages}>
            {BOARD_COLUMNS.map((id) => {
              const active = mobileStage === id;
              const tone = STATUS_TONES[theme.scheme][COLUMN_TONE[id]];
              const label = t(`ownerOrders.tabs.${id}`);
              return (
                <PressableScale
                  key={id}
                  accessibilityRole="tab"
                  aria-selected={active}
                  accessibilityState={{ selected: active }}
                  accessibilityLabel={
                    desk.orders.data ? t('ownerOrders.stage', { label, count: counts[id] }) : label
                  }
                  onPress={() => setMobileStage(id)}
                  style={[
                    styles.stageCard,
                    {
                      backgroundColor: active ? tone.bg : theme.surface,
                      borderColor: active ? tone.line : theme.line,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.stageLabel,
                      {
                        color: active ? tone.ink : theme.muted,
                        fontFamily: active ? theme.fonts.strong : theme.fonts.regular,
                      },
                    ]}
                    numberOfLines={1}
                  >
                    {label}
                  </Text>
                  {desk.orders.data ? (
                    <Text
                      style={[
                        styles.stageCount,
                        {
                          color: active ? tone.ink : theme.meta,
                          fontFamily: theme.fonts.strong,
                        },
                      ]}
                    >
                      {counts[id]}
                    </Text>
                  ) : null}
                </PressableScale>
              );
            })}
          </View>
        ) : null}

        <DeskWait
          loading={desk.orders.isPending}
          error={desk.orders.isError}
          onRetry={() => void desk.orders.refetch()}
        >
          {wide ? (
            openOrders.length === 0 ? (
              <EmptyCard
                icon={ClipboardList}
                title={t('ownerOrders.empty.open')}
                description={t('ownerOrders.emptyBody')}
              />
            ) : liveFiltered.length === 0 ? (
              <EmptyCard
                icon={ClipboardList}
                title={t('ownerOrders.empty.match')}
                description={t('ownerOrders.emptyMatchBody')}
                actionLabel={t('ownerOrders.clearFilters')}
                onAction={() => {
                  setQuery('');
                  setChannel('all');
                }}
              />
            ) : (
              <OrderBoard orders={liveFiltered} side renderCard={desk.card} />
            )
          ) : mobileShown.length === 0 ? (
            <EmptyCard
              icon={ClipboardList}
              title={t(`ownerOrders.empty.${mobileStage}`)}
              description={t('ownerOrders.emptyBody')}
            />
          ) : (
            <CardGrid columns={1}>{mobileShown.map(desk.card)}</CardGrid>
          )}
        </DeskWait>
      </View>

      {desk.sheets}
      {creating && venue ? (
        <CreateOrderSheet
          venueId={desk.venueId}
          slug={venue.slug}
          currency={venue.currency}
          onClose={() => setCreating(false)}
        />
      ) : null}
    </OwnerPage>
  );
}

const styles = StyleSheet.create({
  tools: { flexDirection: 'row', alignItems: 'center', gap: tokens.space[2] },
  toolsPhone: { flexDirection: 'column', alignItems: 'stretch', gap: tokens.space[2] },
  searchWide: { width: 220 },
  searchPhone: { width: '100%' },
  headerCards: { flexDirection: 'row', alignItems: 'center', gap: tokens.space[2] },
  headerCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    minHeight: 40,
    paddingHorizontal: 14,
    borderWidth: 1,
    borderRadius: tokens.owner.controls.radius,
    borderCurve: 'continuous',
  },
  headerCardText: { fontSize: 13, lineHeight: 18 },
  body: { gap: tokens.space[4] },
  mobileStages: { flexDirection: 'row', gap: tokens.space[2] },
  stageCard: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    minHeight: 40,
    paddingHorizontal: 8,
    borderWidth: 1,
    borderRadius: tokens.owner.controls.radius,
    borderCurve: 'continuous',
  },
  stageLabel: { fontSize: 13, lineHeight: 18, flexShrink: 1 },
  stageCount: { fontSize: 12, lineHeight: 16, fontVariant: ['tabular-nums'] },
});
