import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { UtensilsCrossed } from 'lucide-react-native';
import type { FloorTable, Reservation } from '@/lib/api/types';
import { RESERVATIONS_ENABLED } from '@/lib/features';
import { venueDay } from '@/lib/reservations';
import { tokens } from '@/theme/tokens';
import { EmptyCard, FilterChipBar } from '../../kit';
import { BookingList } from './bookings/BookingList';
import { BookingSheet } from './bookings/BookingSheet';
import { bookingCount } from './bookings/bookingSearch';
import { useReservations } from './bookings/useReservations';
import { partyOf } from './plan/chairLayout';
import { needsYou, roomLook } from './plan/roomLook';
import { SEATING_TABS, seatingCounts, seatingList, type SeatingTab } from './plan/seatingList';
import { SeatingCard, type QuickAction } from './SeatingCard';

export type BookingVenue = {
  venueId: string;
  timeZone: string;
  country: string;
  currency: string;
  defaultMinutes: number;
  mayRefund: boolean;
};

/**
 * The list beside the floor plan: All, Reservation (when enabled), and On Dine filter chips with
 * counts, then a card per table or the day's bookings. "+ Add reservation" lives in the Floor page
 * header when RESERVATIONS_ENABLED is true.
 */
export function SeatingColumn({
  tables,
  name,
  holdMinutes,
  now,
  picked,
  onPick,
  detailOf,
  quickFor,
  venue,
  addingBooking,
  onCloseAddBooking,
}: {
  tables: readonly FloorTable[];
  name: (table: FloorTable) => string;
  holdMinutes: number;
  now: Date;
  picked: string | null;
  onPick: (id: string) => void;
  detailOf: (table: FloorTable) => string | null;
  quickFor: (table: FloorTable) => QuickAction | undefined;
  venue: BookingVenue;
  /** Controlled by the Floor header "+ Add reservation" button. */
  addingBooking: boolean;
  onCloseAddBooking: () => void;
}) {
  const { t } = useTranslation();
  const [tab, setTab] = useState<SeatingTab>('all');
  const [date, setDate] = useState(() => venueDay(now.getTime(), venue.timeZone));
  const [editing, setEditing] = useState<Reservation | null>(null);
  const closeSheet = () => {
    setEditing(null);
    onCloseAddBooking();
  };
  const { list, change } = useReservations(
    venue.venueId,
    date,
    closeSheet,
    RESERVATIONS_ENABLED && (tab === 'reservation' || addingBooking),
  );
  const bookings = list.data?.items ?? [];
  const visibleTabs = RESERVATIONS_ENABLED
    ? SEATING_TABS
    : SEATING_TABS.filter((id) => id !== 'reservation');
  const activeTab: SeatingTab = !RESERVATIONS_ENABLED && tab === 'reservation' ? 'all' : tab;
  // The Reservation count shows once its list has loaded; before that the tab has no number.
  const counts: Record<SeatingTab, number | undefined> = {
    ...seatingCounts(tables, holdMinutes, now),
    reservation: list.data ? bookingCount(bookings) : undefined,
  };
  const tableLabel = (id: string | null) => {
    const table = tables.find((item) => item.id === id);
    return table ? name(table) : null;
  };
  const sheetOpen = RESERVATIONS_ENABLED && (addingBooking || editing !== null);
  const visibleTables = seatingList(tables, activeTab, holdMinutes, now);

  return (
    <View style={styles.stack}>
      <FilterChipBar
        label={t('ownerFloor.filter.label')}
        value={activeTab}
        onChange={setTab}
        options={visibleTabs.map((id) => ({
          id,
          label: t(`ownerFloor.plan.tab.${id}`),
          count: counts[id],
        }))}
      />
      {RESERVATIONS_ENABLED && activeTab === 'reservation' ? (
        <BookingList
          date={date}
          onDate={setDate}
          bookings={bookings}
          loading={list.isPending}
          error={list.isError}
          onRetry={() => void list.refetch()}
          tableLabel={tableLabel}
          timeZone={venue.timeZone}
          busy={change.isPending}
          onOpen={setEditing}
          onSeat={(booking) =>
            change.mutate({ kind: 'seat', id: booking.id, tableId: booking.tableId ?? undefined })
          }
        />
      ) : visibleTables.length === 0 ? (
        <EmptyCard
          icon={UtensilsCrossed}
          title={t('ownerFloor.plan.emptyDine')}
          description={t('ownerFloor.plan.emptyDineBody')}
          actionLabel={activeTab === 'all' ? undefined : t('ownerFloor.plan.tab.all')}
          onAction={activeTab === 'all' ? undefined : () => setTab('all')}
        />
      ) : (
        <View style={styles.list}>
          {visibleTables.map((table) => {
            const look = roomLook(table, holdMinutes, now);
            return (
              <SeatingCard
                key={table.id}
                table={table}
                name={name(table)}
                look={look}
                need={needsYou(table.status)}
                people={partyOf(table, look)}
                detail={detailOf(table)}
                selected={picked === table.id}
                onPress={() => onPick(table.id)}
                quick={quickFor(table)}
              />
            );
          })}
        </View>
      )}
      {sheetOpen ? (
        <BookingSheet
          booking={editing}
          date={date}
          defaultMinutes={venue.defaultMinutes}
          timeZone={venue.timeZone}
          country={venue.country}
          currency={venue.currency}
          tables={tables}
          tableName={name}
          now={now}
          mayRefund={venue.mayRefund}
          busy={change.isPending}
          onClose={closeSheet}
          onSave={(input) =>
            change.mutate(
              editing ? { kind: 'update', id: editing.id, input } : { kind: 'create', input },
            )
          }
          onAct={(act) => editing && change.mutate({ ...act, id: editing.id })}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  stack: { gap: tokens.space[4] },
  list: { gap: tokens.space[3] },
});
