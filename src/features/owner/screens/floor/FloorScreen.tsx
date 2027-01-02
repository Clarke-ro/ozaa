import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useLocalSearchParams, useRouter, type Href } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Grid2x2 } from 'lucide-react-native';
import type { StaffRole } from '@/features/orders';
import { useOwnerSession } from '@/features/session';
import { api } from '@/lib/api';
import type { FloorTable, Order } from '@/lib/api/types';
import { RESERVATIONS_ENABLED } from '@/lib/features';
import { DEFAULT_CURRENCY } from '@/lib/money';
import { countryForVenue } from '@/lib/phone';
import { reservationSettingsOf } from '@/lib/reservations';
import { useNow } from '@/lib/useNow';
import { tokens } from '@/theme/tokens';
import { Button } from '@/ui/Button';
import { Text } from '@/ui/Text';
import { useTheme } from '@/ui/theme';
import { useOwnerLayout } from '../../chrome/layout';
import { canOpen } from '../../chrome/nav';
import { DeskWait, OwnerPage } from '../../chrome/OwnerPage';
import { ownerKeys } from '../../data/keys';
import { useOwnerPollMs } from '../../data/liveState';
import { ticketAge } from '../../desk/ops';
import { EmptyCard, HeaderAdd, Segmented, ToneTag } from '../../kit';
import { MarkPaidSheet } from '../orders/MarkPaidSheet';
import { useVenuePay } from '../orders/useVenuePay';
import { floorSummary } from './floorSummary';
import { roomOrder } from './plan/areaTabs';
import { FloorPlan } from './plan/FloorPlan';
import { SeatingColumn } from './SeatingColumn';
import { seatDetail } from './seatDetail';
import { TableDetail } from './TableDetail';
import { useFloorActions } from './useFloorActions';
import { useQuickAction } from './useQuickAction';

// Minutes since ordering, and "reserved" from the hold time, only need to move every half minute.
const TICK_MS = 30_000;
// Sample venues are in Accra; a venue with no hours set uses its clock too.
const DEFAULT_TIME_ZONE = 'Africa/Accra';
// The list column beside the plan, from Clarke's picture.
const LIST_WIDTH = 320;

type View_ = 'list' | 'plan';

/**
 * The Floor page, keeping the exact 2-column desktop layout (seating list left, chair-drawn floor
 * plan right) while moving "+ Add reservation" and live occupancy pills cleanly into the header.
 * Phones show the compact Tables | Floor switch right beside the + reservation button.
 */
export function FloorScreen() {
  const theme = useTheme();
  const { t } = useTranslation();
  const router = useRouter();
  const { wide } = useOwnerLayout();
  const venueId = useOwnerSession((state) => state.venueId) ?? '';
  const role = (useOwnerSession((state) => state.role) ?? 'waiter') as StaffRole;
  // A link like /owner/floor?table=tbl_4 (from a notification) opens that table straight away.
  const params = useLocalSearchParams<{ table?: string }>();
  const [picked, setPicked] = useState<string | null>(params.table ?? null);
  const [half, setHalf] = useState<View_>('list');
  const [addingBooking, setAddingBooking] = useState(false);
  const [paying, setPaying] = useState<Order | null>(null);
  // 30 s while the live stream is up, 5 s when it is down (BUILD.md 9.7).
  const pollMs = useOwnerPollMs();
  const now = useNow(TICK_MS);
  const client = useQueryClient();
  const actions = useFloorActions(venueId);
  const { venue, methods } = useVenuePay(venueId);

  const floor = useQuery({
    queryKey: ownerKeys.floor(venueId),
    queryFn: () => api.ownerGetFloor(venueId),
    enabled: Boolean(venueId),
    refetchInterval: pollMs,
  });

  // Number order everywhere, so area tabs and the plan read 1, 2, 3… like the room.
  // While reservations are feature-flagged off, hide booking badges and "Reserved" table states.
  const rawItems = roomOrder(floor.data?.items ?? []);
  const items = RESERVATIONS_ENABLED
    ? rawItems
    : rawItems.map((item) => (item.nextBooking ? { ...item, nextBooking: null } : item));
  const table = items.find((item) => item.id === picked || item.code === picked) ?? null;
  // The sheet asks for this table's order only, once the table is open.
  const billQuery = useQuery({
    queryKey: ownerKeys.order(venueId, table?.orderId ?? ''),
    queryFn: () => api.ownerGetOrder(table?.orderId ?? ''),
    enabled: Boolean(venueId && table?.orderId),
    refetchInterval: pollMs,
  });
  const bill = billQuery.data ?? null;
  const currency = venue.data?.currency ?? DEFAULT_CURRENCY;
  const settings = reservationSettingsOf(venue.data?.reservations);
  const holdMinutes = settings.holdMinutes;
  const clock = new Date(now);
  const summary = floorSummary(items, holdMinutes, clock);
  const name = (item: FloorTable) => item.label ?? t('ownerFloor.tableName', { name: item.code });
  // How long the table has been like this, from the server: since the order moved.
  const minutesOf = (item: FloorTable) => (item.since ? ticketAge(item.since, now).minutes : null);
  const quickFor = useQuickAction({
    bill,
    mayTakePay: role === 'owner' || role === 'manager' || role === 'waiter',
    onPay: setPaying,
  });

  const openAddBooking = () => {
    if (!RESERVATIONS_ENABLED) return;
    if (!wide && half !== 'list') setHalf('list');
    setAddingBooking(true);
  };

  const occupancyStrip =
    items.length > 0 ? (
      <View style={styles.summaryRow}>
        <View
          style={[styles.occupancyTag, { backgroundColor: theme.surface, borderColor: theme.line }]}
        >
          <Text
            style={[styles.occupancyText, { color: theme.text, fontFamily: theme.fonts.strong }]}
          >
            {t('ownerFloor.occupied', { occupied: summary.occupied, total: summary.total })}
          </Text>
        </View>
        {summary.needsAttention > 0 ? (
          <ToneTag
            label={t('ownerFloor.needAttention', { count: summary.needsAttention })}
            tone="alert"
          />
        ) : null}
      </View>
    ) : null;

  const list = (
    <SeatingColumn
      tables={items}
      name={name}
      holdMinutes={holdMinutes}
      now={clock}
      picked={picked}
      onPick={setPicked}
      detailOf={(item) => seatDetail(item, minutesOf(item), t)}
      quickFor={quickFor}
      addingBooking={addingBooking}
      onCloseAddBooking={() => setAddingBooking(false)}
      venue={{
        venueId,
        timeZone: venue.data?.hours?.timezone ?? DEFAULT_TIME_ZONE,
        country: countryForVenue({
          timezone: venue.data?.hours?.timezone,
          currency: venue.data?.currency,
        }),
        currency,
        defaultMinutes: settings.defaultMinutes,
        mayRefund: role === 'owner' || role === 'manager',
      }}
    />
  );
  const plan = (
    <FloorPlan
      tables={items}
      name={name}
      holdMinutes={holdMinutes}
      now={clock}
      picked={picked}
      onPick={setPicked}
    />
  );

  const canPos = canOpen(role, '/owner/pos');
  const canOrders = canOpen(role, '/owner/orders');

  return (
    <OwnerPage
      width="wide"
      title={t('owner.floor')}
      tools={wide ? occupancyStrip : undefined}
      action={
        items.length > 0 ? (
          wide ? (
            RESERVATIONS_ENABLED ? (
              <Button label={t('ownerBookings.add')} size="md" onPress={openAddBooking} />
            ) : undefined
          ) : (
            <View style={styles.phoneHeaderActions}>
              <Segmented<View_>
                label={t('ownerFloor.plan.show')}
                value={half}
                onChange={setHalf}
                options={[
                  { id: 'list', label: t('ownerFloor.plan.listTab') },
                  { id: 'plan', label: t('ownerFloor.plan.planTab') },
                ]}
              />
              {RESERVATIONS_ENABLED ? (
                <HeaderAdd label={t('ownerBookings.add')} onPress={openAddBooking} />
              ) : null}
            </View>
          )
        ) : undefined
      }
    >
      <DeskWait
        loading={floor.isPending}
        error={floor.isError}
        onRetry={() => void floor.refetch()}
      >
        {items.length === 0 ? (
          <EmptyCard
            icon={Grid2x2}
            title={t('owner.emptyFloor')}
            description={t('ownerLead.floor')}
          />
        ) : wide ? (
          <View style={styles.columns}>
            <View style={styles.list}>{list}</View>
            <View style={styles.plan}>{plan}</View>
          </View>
        ) : (
          <View style={styles.phoneStack}>
            {occupancyStrip}
            {half === 'list' ? list : plan}
          </View>
        )}
      </DeskWait>
      {table ? (
        <TableDetail
          table={table}
          bill={bill}
          billLoading={Boolean(table.orderId) && billQuery.isPending && !bill}
          currency={currency}
          role={role}
          actions={actions}
          onMarkPaid={(order) => {
            // One sheet at a time: close the table, then ask how it was paid.
            setPicked(null);
            setPaying(order);
          }}
          onAddItems={
            canPos
              ? () => {
                  const code = table.code;
                  setPicked(null);
                  router.push(`/owner/pos?table=${encodeURIComponent(code)}` as Href);
                }
              : undefined
          }
          onOpenOrder={
            canOrders
              ? (orderId) => {
                  setPicked(null);
                  router.push(`/owner/orders/${orderId}` as Href);
                }
              : undefined
          }
          onClose={() => setPicked(null)}
        />
      ) : null}
      {paying ? (
        <MarkPaidSheet
          order={paying}
          venueId={venueId}
          methods={methods}
          currency={currency}
          onClose={() => {
            setPaying(null);
            void client.invalidateQueries({ queryKey: ownerKeys.floor(venueId) });
          }}
        />
      ) : null}
    </OwnerPage>
  );
}

const styles = StyleSheet.create({
  columns: { flexDirection: 'row', alignItems: 'flex-start', gap: tokens.space[6] },
  list: { width: LIST_WIDTH },
  plan: { flex: 1, minWidth: 0 },
  phoneStack: { gap: tokens.space[3] },
  phoneHeaderActions: { flexDirection: 'row', alignItems: 'center', gap: tokens.space[2] },
  summaryRow: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 8 },
  occupancyTag: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 6,
    borderWidth: 1,
  },
  occupancyText: { fontSize: 12, lineHeight: 16, fontVariant: ['tabular-nums'] },
});
