import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { ClipboardList } from 'lucide-react-native';
import { useOwnerLayout } from '../../chrome/layout';
import { DeskWait, OwnerPage } from '../../chrome/OwnerPage';
import { ORDER_FILTERS, PHONE_FILTERS, inFilter, type OrderFilter } from '../../desk/orderBoard';
import { ORDER_RANGES, type OrderRange } from '../../desk/orderRange';
import { CardGrid, EmptyCard, HeaderAdd, PeriodSelect } from '../../kit';
import { CreateOrderSheet } from './CreateOrderSheet';
import { OrderBoard } from './OrderBoard';
import { PageTabs } from '../../chrome/PageTabs';
import { useOrderDesk } from './useOrderDesk';
import { OrderHistory } from './history/OrderHistory';
import { useOwnerSession } from '@/features/session';
import { Button } from '@/ui/Button';
import { tokens } from '@/theme/tokens';
import { DEFAULT_CURRENCY } from '@/lib/money';

// Only a safety net while the venue loads; every venue has a zone in its opening hours.
const FALLBACK_ZONE = 'Africa/Accra';

/**
 * The counter's view of every order. Wide screens: "Open" shows the board (New, In the kitchen and
 * Ready side by side, each with an arrow to see them all). History holds the finished orders.
 * Phones have no board: one row of tabs and the tickets of the picked one under it. The counter
 * accepts, rejects and hands out; the cooks start and finish on the kitchen display, which owners
 * and managers open from the header. Tapping a card opens the order, where every step still works.
 */
export function OrdersScreen() {
  const { t } = useTranslation();
  const { wide, desktop } = useOwnerLayout();
  const [picked, setPicked] = useState<OrderFilter | null>(null);
  // Each layout starts on its own first chip and ignores one that only the other has.
  const filters = wide ? ORDER_FILTERS : PHONE_FILTERS;
  const filter = picked && filters.includes(picked) ? picked : (filters[0] ?? 'open');
  const [range, setRange] = useState<OrderRange>('today');
  const [creating, setCreating] = useState(false);
  const desk = useOrderDesk(range, !wide);
  const venue = desk.venue.data;
  const router = useRouter();
  const role = useOwnerSession((state) => state.role);
  const mayCook = role === 'owner' || role === 'manager';

  const all = desk.orders.data?.items ?? [];
  // Open orders are always the board on a wide screen (Clarke, 1 Dec 2026: no Board / List switch).
  const board = wide && filter === 'open';
  const history = filter === 'history';
  // Oldest first while still in the kitchen: whoever has waited longest is at the top.
  const shown = all
    .filter((o) => inFilter(o.status, filter))
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  const create = () => setCreating(true);

  return (
    <OwnerPage
      title={t('owner.orders')}
      width="wide"
      // The period sits in the header beside Create order (Clarke, 1 Dec 2026).
      tools={
        <View style={styles.tools}>
          {mayCook ? (
            <Button
              label={t('ownerOrders.kitchenDisplay')}
              tone="secondary"
              size="md"
              onPress={() => router.push('/owner/kitchen')}
            />
          ) : null}
          <PeriodSelect<OrderRange>
            label={t('ownerOrders.range.label')}
            value={range}
            onChange={setRange}
            options={ORDER_RANGES.map((id) => ({ id, label: t(`ownerOrders.range.${id}`) }))}
          />
        </View>
      }
      action={
        desk.canCreate && venue ? (
          <HeaderAdd label={t('ownerOrders.create.open')} onPress={create} />
        ) : undefined
      }
      // Which orders to show, as slim tabs under the title like the rest of the app.
      tabs={
        <PageTabs<OrderFilter>
          label={t('ownerOrders.range.label')}
          value={filter}
          onChange={setPicked}
          tabs={filters.map((id) => ({
            id,
            label: t(`ownerOrders.tabs.${id}`),
          }))}
        />
      }
    >
      {history ? (
        <OrderHistory
          range={range}
          wide={wide}
          currency={venue?.currency ?? DEFAULT_CURRENCY}
          timeZone={venue?.hours.timezone ?? FALLBACK_ZONE}
        />
      ) : (
        <DeskWait
          loading={desk.orders.isPending}
          error={desk.orders.isError}
          onRetry={() => void desk.orders.refetch()}
        >
          {shown.length === 0 ? (
            <EmptyCard
              icon={ClipboardList}
              title={t(`ownerOrders.empty.${filter}`)}
              description={t('ownerOrders.emptyBody')}
            />
          ) : board ? (
            <OrderBoard orders={shown} side={wide} renderCard={desk.card} />
          ) : (
            <CardGrid columns={desktop ? 3 : wide ? 2 : 1}>{shown.map(desk.card)}</CardGrid>
          )}
        </DeskWait>
      )}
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
});
