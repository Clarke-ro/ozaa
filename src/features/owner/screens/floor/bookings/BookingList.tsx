import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { CalendarClock } from 'lucide-react-native';
import type { Reservation } from '@/lib/api/types';
import { tokens } from '@/theme/tokens';
import { EmptyCard, SearchBox } from '../../../kit';
import { DeskWait } from '../../../chrome/OwnerPage';
import { BookingCard } from './BookingCard';
import { bookingOrder, matchesSearch } from './bookingSearch';
import { DayBar } from './DayBar';

/** The Reservation tab: the day bar, a guest search, then the day's bookings, earliest first. */
export function BookingList({
  date,
  onDate,
  bookings,
  loading,
  error,
  onRetry,
  tableLabel,
  timeZone,
  busy,
  onOpen,
  onSeat,
}: {
  date: string;
  onDate: (date: string) => void;
  bookings: readonly Reservation[];
  loading: boolean;
  error: boolean;
  onRetry: () => void;
  tableLabel: (tableId: string | null) => string | null;
  timeZone: string;
  busy?: boolean;
  onOpen: (booking: Reservation) => void;
  onSeat?: (booking: Reservation) => void;
}) {
  const { t } = useTranslation();
  const [search, setSearch] = useState('');
  const shown = bookingOrder(bookings).filter((booking) =>
    matchesSearch({ ...booking, tableLabel: tableLabel(booking.tableId) }, search),
  );
  return (
    <View style={styles.stack}>
      <DayBar date={date} onChange={onDate} />
      <SearchBox value={search} onChange={setSearch} label={t('ownerBookings.search')} />
      <DeskWait loading={loading} error={error} onRetry={onRetry}>
        {shown.length === 0 ? (
          <EmptyCard
            icon={CalendarClock}
            title={t(search.trim() ? 'ownerBookings.noMatch' : 'ownerBookings.none')}
            description={t(search.trim() ? 'ownerBookings.noMatchHint' : 'ownerBookings.noneHint')}
          />
        ) : (
          <View style={styles.list}>
            {shown.map((booking) => (
              <BookingCard
                key={booking.id}
                booking={booking}
                tableLabel={tableLabel(booking.tableId)}
                timeZone={timeZone}
                busy={busy}
                onPress={() => onOpen(booking)}
                onSeat={onSeat ? () => onSeat(booking) : undefined}
              />
            ))}
          </View>
        )}
      </DeskWait>
    </View>
  );
}

const styles = StyleSheet.create({
  stack: { gap: tokens.space[3] },
  list: { gap: tokens.space[3] },
});
