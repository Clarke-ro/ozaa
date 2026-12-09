import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useLocalSearchParams } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Grid2x2 } from 'lucide-react-native';
import type { StaffRole } from '@/features/orders';
import { useOwnerSession } from '@/features/session';
import { api } from '@/lib/api';
import type { FloorTable, Order } from '@/lib/api/types';
import { DEFAULT_CURRENCY } from '@/lib/money';
import { countryForVenue } from '@/lib/phone';
import { reservationSettingsOf } from '@/lib/reservations';
import { useNow } from '@/lib/useNow';
import { useOwnerPollMs } from '../../data/liveState';
import { tokens } from '@/theme/tokens';
import { useOwnerLayout } from '../../chrome/layout';
import { DeskWait, OwnerPage } from '../../chrome/OwnerPage';
import { ownerKeys } from '../../data/keys';
import { ticketAge } from '../../desk/ops';
import { EmptyCard, Segmented } from '../../kit';
import { useWaiterCalls } from '../calls/useWaiterCalls';
import { MarkPaidSheet } from '../orders/MarkPaidSheet';
import { useVenuePay } from '../orders/useVenuePay';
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
 * The Tables page, laid out like Clarke's picture (9 Dec 2026, BUILD.md 9b.3): the list of tables
 * on the left; area tabs, a legend and the floor plan on the right. On a
 * phone the two halves are tabs. Tapping a table, in either, opens its bill in a sheet.
 */
export function FloorScreen() {
  const { t } = useTranslation();
  const { wide } = useOwnerLayout();
  const venueId = useOwnerSession((state) => state.venueId) ?? '';
  const role = (useOwnerSession((state) => state.role) ?? 'waiter') as StaffRole;
  // A link like /owner/floor?table=tbl_4 (from a notification) opens that table straight away.
  const params = useLocalSearchParams<{ table?: string }>();
  const [picked, setPicked] = useState<string | null>(params.table ?? null);
  const [half, setHalf] = useState<View_>('list');
  const [paying, setPaying] = useState<Order | null>(null);
  // 30 s while the live stream is up, 5 s when it is down (BUILD.md 9.7).
  const pollMs = useOwnerPollMs();
  const now = useNow(TICK_MS);
  const client = useQueryClient();
  const actions = useFloorActions(venueId);
  const { venue, methods } = useVenuePay(venueId);
  const { calls } = useWaiterCalls(venueId);

  const floor = useQuery({
    queryKey: ownerKeys.floor(venueId),
    queryFn: () => api.ownerGetFloor(venueId),
    enabled: Boolean(venueId),
    refetchInterval: pollMs,
  });

  // Number order everywhere, so area tabs and the plan read 1, 2, 3… like the room.
  const items = roomOrder(floor.data?.items ?? []);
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
  const name = (item: FloorTable) => item.label ?? t('ownerFloor.tableName', { name: item.code });
  // How long the table has been like this, from the server: since the call, or the order moved.
  const minutesOf = (item: FloorTable) => (item.since ? ticketAge(item.since, now).minutes : null);
  const quickFor = useQuickAction({
    calls: calls.data?.items ?? [],
    actions,
    bill,
    mayTakePay: role === 'owner' || role === 'manager' || role === 'waiter',
    onPay: setPaying,
  });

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

  return (
    <OwnerPage
      width="wide"
      title={t('owner.floor')}
      // Phones (Clarke, 9 Dec 2026): the Tables | Floor switch sits in the header, on the title's
      // line. Wide screens show both halves side by side, as in his picture.
      action={
        !wide && items.length > 0 ? (
          <Segmented<View_>
            label={t('ownerFloor.plan.show')}
            value={half}
            onChange={setHalf}
            options={[
              { id: 'list', label: t('ownerFloor.plan.listTab') },
              { id: 'plan', label: t('ownerFloor.plan.planTab') },
            ]}
          />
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
        ) : half === 'list' ? (
          list
        ) : (
          plan
        )}
      </DeskWait>
      {table && (!table.orderId || bill || billQuery.isError) ? (
        <TableDetail
          table={table}
          bill={bill}
          currency={currency}
          role={role}
          actions={actions}
          onMarkPaid={(order) => {
            // One sheet at a time: close the table, then ask how it was paid.
            setPicked(null);
            setPaying(order);
          }}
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
});
