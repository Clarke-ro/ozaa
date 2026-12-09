import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import type { FloorTable, Reservation } from '@/lib/api/types';
import { venueDay } from '@/lib/reservations';
import { tokens } from '@/theme/tokens';
import { Button } from '@/ui/Button';
import { FilterChips } from '@/ui/FilterChips';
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
 * The list beside the plan (Clarke's picture): All, Reservation and On Dine with counts, the one
 * filled "+ Add reservation" button, then a card per table, or the day's bookings.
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
}) {
  const { t } = useTranslation();
  const [tab, setTab] = useState<SeatingTab>('all');
  const [date, setDate] = useState(() => venueDay(now.getTime(), venue.timeZone));
  // null: no sheet; 'new': adding; a booking: editing it.
  const [sheet, setSheet] = useState<Reservation | 'new' | null>(null);
  const { list, change } = useReservations(
    venue.venueId,
    date,
    () => setSheet(null),
    tab === 'reservation',
  );
  const bookings = list.data?.items ?? [];
  // The Reservation count shows once its list has loaded; before that the tab has no number.
  const counts: Record<SeatingTab, number | undefined> = {
    ...seatingCounts(tables, holdMinutes, now),
    reservation: list.data ? bookingCount(bookings) : undefined,
  };
  const tableLabel = (id: string | null) => {
    const table = tables.find((item) => item.id === id);
    return table ? name(table) : null;
  };
  const editing = sheet && sheet !== 'new' ? sheet : null;

  return (
    <View style={styles.stack}>
      <FilterChips
        label={t('ownerFloor.filter.label')}
        value={tab}
        onChange={setTab}
        items={SEATING_TABS.map((id) => ({
          id,
          label: t(`ownerFloor.plan.tab.${id}`),
          count: counts[id],
        }))}
      />
      <Button label={t('ownerBookings.add')} onPress={() => setSheet('new')} />
      {tab === 'reservation' ? (
        <BookingList
          date={date}
          onDate={setDate}
          bookings={bookings}
          loading={list.isPending}
          error={list.isError}
          onRetry={() => void list.refetch()}
          tableLabel={tableLabel}
          timeZone={venue.timeZone}
          onOpen={setSheet}
        />
      ) : (
        <View style={styles.list}>
          {seatingList(tables, tab, holdMinutes, now).map((table) => {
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
      {sheet ? (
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
          onClose={() => setSheet(null)}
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
