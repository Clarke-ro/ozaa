import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Clock, Phone, StickyNote, User } from 'lucide-react-native';
import type {
  FloorTable,
  ManualPaymentMethod,
  Reservation,
  ReservationInput,
} from '@/lib/api/types';
import { tokens } from '@/theme/tokens';
import { Button } from '@/ui/Button';
import { Text } from '@/ui/Text';
import { useTheme } from '@/ui/theme';
import { Chips, Field, ModalSheet, Stepper } from '../../../kit';
import { bookingDraftOf, checkBooking, type BookingDraft } from '../../../desk/bookingForm';
import { BookingActions } from './BookingActions';
import { DayBar } from './DayBar';

const NO_TABLE = '__none';

/**
 * Add or edit a booking: who, when, how many, which table. The phone is optional and is only for
 * reaching the guest about this booking (Act 843). Editing a booking still to come also shows
 * what staff can do with it (BookingActions).
 */
export function BookingSheet({
  booking,
  date,
  defaultMinutes,
  timeZone,
  country,
  currency,
  tables,
  tableName,
  now,
  mayRefund,
  busy,
  onClose,
  onSave,
  onAct,
}: {
  booking: Reservation | null;
  date: string;
  defaultMinutes: number;
  timeZone: string;
  country: string;
  currency: string;
  tables: readonly FloorTable[];
  tableName: (table: FloorTable) => string;
  now: Date;
  mayRefund: boolean;
  busy: boolean;
  onClose: () => void;
  onSave: (input: ReservationInput) => void;
  onAct: (
    act:
      | { kind: 'seat' | 'noShow' | 'cancel' | 'refund' }
      | { kind: 'deposit'; method: ManualPaymentMethod },
  ) => void;
}) {
  const theme = useTheme();
  const { t } = useTranslation();
  const [draft, setDraft] = useState<BookingDraft>(() =>
    bookingDraftOf(booking, { date, minutes: defaultMinutes, timeZone }),
  );
  const [showErrors, setShowErrors] = useState(false);
  const check = checkBooking(draft, { timeZone, country });
  const error = (field: string) =>
    showErrors && !check.ok && check.field === field
      ? t(`ownerBookings.form.err.${field}`)
      : undefined;
  const set = <K extends keyof BookingDraft>(key: K, value: BookingDraft[K]) =>
    setDraft({ ...draft, [key]: value });
  const editable = !booking || booking.status === 'booked';
  const save = () => {
    if (!check.ok) {
      setShowErrors(true);
      return;
    }
    onSave(check.input);
  };

  return (
    <ModalSheet
      visible
      onClose={onClose}
      title={t(booking ? 'ownerBookings.form.editTitle' : 'ownerBookings.form.addTitle')}
    >
      {booking && !editable ? (
        <Text variant="body" style={{ color: theme.muted }}>
          {t(`ownerBookings.closedNote.${booking.status}`)}
        </Text>
      ) : null}
      <Field
        icon={User}
        label={t('ownerBookings.form.name')}
        value={draft.name}
        onChangeText={(text) => set('name', text)}
        maxLength={60}
        autoCapitalize="words"
        editable={editable}
        error={error('name')}
      />
      <Field
        icon={Phone}
        label={t('ownerBookings.form.phone')}
        hint={t('ownerBookings.form.phoneHint')}
        value={draft.phone}
        onChangeText={(text) => set('phone', text)}
        keyboardType="phone-pad"
        autoComplete="off"
        editable={editable}
        error={error('phone')}
      />
      <DayBar date={draft.date} onChange={(next) => set('date', next)} />
      <View style={styles.row}>
        <View style={styles.flex}>
          <Field
            icon={Clock}
            label={t('ownerBookings.form.time')}
            hint={t('ownerBookings.form.timeHint')}
            value={draft.time}
            onChangeText={(text) => set('time', text)}
            maxLength={5}
            editable={editable}
            error={error('time')}
          />
        </View>
        <View style={styles.group}>
          <Text variant="body-strong" style={{ color: theme.muted }}>
            {t('ownerBookings.form.party')}
          </Text>
          <Stepper
            label={t('ownerBookings.form.party')}
            value={Number(draft.partySize) || 1}
            min={1}
            max={30}
            onChange={(n) => set('partySize', String(n))}
          />
        </View>
      </View>
      <View style={styles.group}>
        <Text variant="body-strong" style={{ color: theme.muted }}>
          {t('ownerBookings.form.table')}
        </Text>
        <Chips
          single
          label={t('ownerBookings.form.table')}
          options={[
            { id: NO_TABLE, label: t('ownerBookings.form.noTable') },
            ...tables.map((table) => ({ id: table.id, label: tableName(table) })),
          ]}
          selected={[draft.tableId ?? NO_TABLE]}
          onChange={([id]) => set('tableId', !id || id === NO_TABLE ? null : id)}
        />
      </View>
      <View style={styles.group}>
        <Text variant="body-strong" style={{ color: theme.muted }}>
          {t('ownerBookings.form.length')}
        </Text>
        <Stepper
          label={t('ownerBookings.form.length')}
          value={Number(draft.minutes) || defaultMinutes}
          min={30}
          max={360}
          step={15}
          unit={t('ownerReservations.min')}
          onChange={(n) => set('minutes', String(n))}
        />
        {error('length') ? (
          <Text variant="caption" style={{ color: theme.error }}>
            {error('length')}
          </Text>
        ) : null}
      </View>
      <Field
        icon={StickyNote}
        label={t('ownerBookings.form.note')}
        value={draft.note}
        onChangeText={(text) => set('note', text)}
        maxLength={200}
        editable={editable}
        error={error('note') ?? error('party')}
      />
      {editable ? (
        <Button
          label={t(booking ? 'ownerBookings.form.save' : 'ownerBookings.form.add')}
          onPress={save}
          loading={busy}
        />
      ) : null}
      {booking ? (
        <BookingActions
          booking={booking}
          currency={currency}
          now={now}
          mayRefund={mayRefund}
          busy={busy}
          onSeat={() => onAct({ kind: 'seat' })}
          onNoShow={() => onAct({ kind: 'noShow' })}
          onCancel={() => onAct({ kind: 'cancel' })}
          onDeposit={(method) => onAct({ kind: 'deposit', method })}
          onRefund={() => onAct({ kind: 'refund' })}
        />
      ) : null}
    </ModalSheet>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: tokens.space[3] },
  flex: { flex: 1 },
  group: { gap: tokens.space[2] },
});
