import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { ClipboardList } from 'lucide-react-native';
import { tokens } from '@/theme/tokens';
import { useOwnerLayout } from '../../chrome/layout';
import { DeskWait, OwnerPage } from '../../chrome/OwnerPage';
import { ORDER_FILTERS, PHONE_FILTERS, inFilter, type OrderFilter } from '../../desk/orderBoard';
import { ORDER_RANGES, type OrderRange } from '../../desk/orderRange';
import { CardGrid, EmptyCard, HeaderAdd, PeriodSelect } from '../../kit';
import { CreateOrderSheet } from './CreateOrderSheet';
import { OrderBoard } from './OrderBoard';
import { PageTabs } from '../../chrome/PageTabs';
import { useOrderDesk } from './useOrderDesk';

/**
 * Kitchen tickets. Wide screens: "Open" shows the board (New, Cooking and Ready side by side, each
 * with an arrow to see them all); Served, Rejected and All are lists. Phones have no board: one row
 * of tabs (New, Cooking, Ready, Served, Rejected, All) and the tickets of the picked one under it.
 * A card shows the dishes and only the next step this person may take; tapping it opens the order.
 */
export function OrdersScreen() {
  const { t } = useTranslation();
  const { wide, desktop } = useOwnerLayout();
  const [picked, setPicked] = useState<OrderFilter | null>(null);
  // Each layout starts on its own first chip and ignores one that only the other has.
  const filters = wide ? ORDER_FILTERS : PHONE_FILTERS;
  const filter = picked && filters.includes(picked) ? picked : (filters[0] ?? 'all');
  const [range, setRange] = useState<OrderRange>('today');
  const [creating, setCreating] = useState(false);
  const desk = useOrderDesk(range, !wide);
  const venue = desk.venue.data;

  const all = desk.orders.data?.items ?? [];
  const live = filter === 'open' || filter === 'new' || filter === 'cooking' || filter === 'ready';
  // Open orders are always the board on a wide screen (Clarke, 1 Dec 2026: no Board / List switch).
  const board = wide && filter === 'open';
  // Oldest first while still in the kitchen (who has waited longest), newest first once done.
  const shown = all
    .filter((o) => inFilter(o.status, filter))
    .sort((a, b) =>
      !live ? b.createdAt.localeCompare(a.createdAt) : a.createdAt.localeCompare(b.createdAt),
    );
  const create = () => setCreating(true);

  return (
    <OwnerPage
      title={t('owner.orders')}
      subtitle={t('ownerOrders.lead')}
      width="wide"
      // A clean header: just Create order. The period sits in the row under the tabs.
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
      <View style={styles.toolbar}>
        <PeriodSelect<OrderRange>
          label={t('ownerOrders.range.label')}
          value={range}
          onChange={setRange}
          options={ORDER_RANGES.map((id) => ({ id, label: t(`ownerOrders.range.${id}`) }))}
        />
      </View>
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
      {desk.paySheet}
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
  toolbar: { flexDirection: 'row', alignItems: 'center', gap: tokens.space[2] },
});
