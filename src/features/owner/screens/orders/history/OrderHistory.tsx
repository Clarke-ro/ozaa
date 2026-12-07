import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { History } from 'lucide-react-native';
import type { Order } from '@/lib/api/types';
import type { Pesewas } from '@/lib/brand';
import { formatMoney } from '@/lib/money';
import { useNow } from '@/lib/useNow';
import { tokens } from '@/theme/tokens';
import { Button } from '@/ui/Button';
import { Text } from '@/ui/Text';
import { fontFamily, useTheme } from '@/ui/theme';
import { DeskWait } from '../../../chrome/OwnerPage';
import { Chips, EmptyCard, ListCard, SearchBox } from '../../../kit';
import {
  HISTORY_FILTERS,
  groupByDay,
  historyTotals,
  searchOrders,
  type HistoryFilter,
} from '../../../desk/orderHistory';
import { midnight, type OrderRange } from '../../../desk/orderRange';
import { orderPlace } from '../orderPlace';
import { HistoryHeader } from './HistoryHeader';
import { HistoryRow } from './HistoryRow';
import { useOrderHistory } from './useOrderHistory';

/**
 * Orders' History tab (Clarke, 7 Dec 2026): finished orders for the period, found by number,
 * table or name, filtered to served or rejected, grouped by day with each day's count and money
 * paid. Wide screens show one table; phones a two-line list per day. Older orders load a page at
 * a time. Search runs on the pages already loaded.
 */
export function OrderHistory({
  range,
  wide,
  currency,
  timeZone,
}: {
  range: OrderRange;
  wide: boolean;
  currency: string;
  timeZone: string;
}) {
  const theme = useTheme();
  const { t, i18n } = useTranslation();
  const router = useRouter();
  const [filter, setFilter] = useState<HistoryFilter>('all');
  const [search, setSearch] = useState('');
  const { query, items } = useOrderHistory(range, filter, timeZone);
  const shown = searchOrders(items, search, (o) => orderPlace(o, t).where);
  const days = groupByDay(shown, timeZone);
  const totals = historyTotals(shown);
  const money = (amount: Pesewas) => formatMoney(amount, currency);

  const now = useNow(60_000);
  const today = Date.parse(midnight(now, 0, timeZone));
  const yesterday = Date.parse(midnight(now, 1, timeZone));
  const dayLabel = (day: string, orders: Order[]) => {
    const date = new Date(`${day}T12:00:00Z`).toLocaleDateString(i18n.language, {
      weekday: 'short',
      day: 'numeric',
      month: 'short',
      timeZone: 'UTC',
    });
    const first = Date.parse(orders[0]!.createdAt);
    const name =
      first >= today
        ? t('ownerOrders.history.today', { date })
        : first >= yesterday
          ? t('ownerOrders.history.yesterday', { date })
          : date;
    const sum = historyTotals(orders);
    return {
      name,
      sum: t('ownerOrders.history.day', { count: sum.count, paid: money(sum.paidPesewas) }),
    };
  };
  const row = (order: Order) => (
    <HistoryRow
      key={order.id}
      order={order}
      wide={wide}
      currency={currency}
      timeZone={timeZone}
      onOpen={() => router.push(`/owner/orders/${order.id}`)}
    />
  );
  const dayHead = (day: string, orders: Order[]) => {
    const label = dayLabel(day, orders);
    return (
      <Text
        key={`d-${day}`}
        accessibilityRole="header"
        style={[styles.day, wide && [styles.dayBand, { backgroundColor: theme.wash }]]}
      >
        {label.name}
        <Text style={[styles.daySum, { color: theme.meta }]}> · {label.sum}</Text>
      </Text>
    );
  };

  return (
    <View style={styles.page}>
      <View style={[styles.tools, !wide && styles.toolsPhone]}>
        <SearchBox
          value={search}
          onChange={setSearch}
          label={t('ownerOrders.history.search')}
          fixed={wide}
        />
        <Chips<HistoryFilter>
          label={t('ownerOrders.history.filtersLabel')}
          single
          options={HISTORY_FILTERS.map((id) => ({
            id,
            label: t(`ownerOrders.history.filters.${id}`),
          }))}
          selected={[filter]}
          onChange={(next) => setFilter(next[0] ?? 'all')}
        />
        {wide && items.length > 0 ? (
          <Text style={[styles.summary, { color: theme.muted }]}>
            {t('ownerOrders.history.summary', {
              count: totals.count,
              paid: money(totals.paidPesewas),
            })}
          </Text>
        ) : null}
      </View>
      <DeskWait
        loading={query.isPending}
        error={query.isError}
        onRetry={() => void query.refetch()}
      >
        {days.length === 0 ? (
          <EmptyCard
            icon={History}
            title={
              search.trim()
                ? t('ownerOrders.history.emptySearch')
                : t(`ownerOrders.history.empty.${filter}`)
            }
            description={t('ownerOrders.history.emptyBody')}
          />
        ) : wide ? (
          <ListCard>
            <HistoryHeader key="head" />
            {days.flatMap((d) => [dayHead(d.day, d.orders), ...d.orders.map(row)])}
          </ListCard>
        ) : (
          days.map((d) => (
            <View key={d.day} style={styles.phoneDay}>
              {dayHead(d.day, d.orders)}
              <ListCard>{d.orders.map(row)}</ListCard>
            </View>
          ))
        )}
        {query.hasNextPage ? (
          <View style={styles.older}>
            <Button
              label={t('ownerOrders.history.older')}
              tone="secondary"
              size="md"
              loading={query.isFetchingNextPage}
              onPress={() => void query.fetchNextPage()}
            />
          </View>
        ) : null}
      </DeskWait>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { gap: tokens.space[4] },
  tools: { flexDirection: 'row', alignItems: 'center', gap: tokens.space[3], flexWrap: 'wrap' },
  toolsPhone: { flexDirection: 'column', alignItems: 'stretch' },
  summary: { marginLeft: 'auto', fontSize: 14, lineHeight: 20 },
  day: { fontSize: 13, lineHeight: 18, fontFamily: fontFamily.strong },
  dayBand: { paddingHorizontal: tokens.space[5], paddingVertical: tokens.space[2] },
  daySum: { fontSize: 13, lineHeight: 18, fontFamily: fontFamily.regular },
  phoneDay: { gap: tokens.space[2] },
  older: { alignItems: 'center', paddingTop: tokens.space[2] },
});
