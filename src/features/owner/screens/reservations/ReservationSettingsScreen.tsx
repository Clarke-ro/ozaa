import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { useOwnerSession } from '@/features/session';
import { api } from '@/lib/api';
import { pesewas } from '@/lib/brand';
import { formatMoney } from '@/lib/money';
import { depositFor, type DepositMode } from '@/lib/reservations';
import { tokens } from '@/theme/tokens';
import { Text } from '@/ui/Text';
import { useTheme } from '@/ui/theme';
import { DeskWait, OwnerPage } from '../../chrome/OwnerPage';
import { ownerKeys } from '../../data/keys';
import { useDraft } from '../../data/useDraft';
import { useSaveVenue } from '../../data/useSaveVenue';
import {
  checkReservationSettings,
  reservationDraftOf,
  type ReservationDraft,
} from '../../desk/reservationSettingsForm';
import { SaveBar, Section, SectionBody, Segmented, Stepper } from '../../kit';
import { MoneyInput, SettingRow } from '../ordering/SettingRow';

const MODES: readonly DepositMode[] = ['off', 'per_guest', 'per_booking'];
// The example under the deposit: a party of four, a common booking.
const EXAMPLE_PARTY = 4;

/**
 * Settings > Reservations (BUILD.md 9b.2): how long a booking keeps its table, how early a free
 * table shows as reserved, and the deposit (Clarke, 9 Dec 2026: the owner's choice). Staff mark a
 * deposit paid by hand, like any manual payment, so Cravins never holds the money.
 */
export function ReservationSettingsScreen() {
  const theme = useTheme();
  const { t } = useTranslation();
  const venueId = useOwnerSession((state) => state.venueId) ?? '';
  const venue = useQuery({
    queryKey: ownerKeys.venue(venueId),
    queryFn: () => api.ownerGetVenue(venueId),
    enabled: Boolean(venueId),
  });
  const draft = useDraft<ReservationDraft>(reservationDraftOf(venue.data?.reservations));
  const [showErrors, setShowErrors] = useState(false);
  const save = useSaveVenue(venueId, () => {
    setShowErrors(false);
    draft.reset();
  });
  const f = draft.value;
  const check = checkReservationSettings(f);
  const error = (field: 'length' | 'hold' | 'amount') =>
    showErrors && !check.ok && check.field === field
      ? t(`ownerReservations.err.${field}`)
      : undefined;
  const money = (amount: number) => formatMoney(pesewas(amount), venue.data?.currency);
  // "GH₵" for the money box: the currency's own symbol, without the number.
  const symbol = money(0).replace(/[\d.,\s]/g, '');
  const example =
    check.ok && check.settings.deposit.mode !== 'off'
      ? depositFor(check.settings.deposit, EXAMPLE_PARTY)
      : null;

  const submit = () => {
    if (!check.ok) {
      setShowErrors(true);
      return;
    }
    save.mutate({ reservations: check.settings });
  };

  return (
    <OwnerPage
      title={t('owner.reservations')}
      footer={
        <SaveBar
          visible={draft.dirty}
          saving={save.isPending}
          onDiscard={() => {
            draft.reset();
            setShowErrors(false);
          }}
          onSave={submit}
        />
      }
    >
      <DeskWait
        loading={venue.isPending}
        error={venue.isError}
        onRetry={() => void venue.refetch()}
      >
        <Section title={t('ownerReservations.bookings')}>
          <SectionBody>
            <View style={styles.stack}>
              <SettingRow
                label={t('ownerReservations.length')}
                hint={t('ownerReservations.lengthHint')}
                error={error('length')}
              >
                <Stepper
                  label={t('ownerReservations.length')}
                  value={Number.parseInt(f.defaultMinutes, 10) || 0}
                  min={30}
                  max={360}
                  step={15}
                  unit={t('ownerReservations.min')}
                  onChange={(n) => draft.set('defaultMinutes', String(n))}
                />
              </SettingRow>
              <SettingRow
                label={t('ownerReservations.hold')}
                hint={t('ownerReservations.holdHint')}
                error={error('hold')}
              >
                <Stepper
                  label={t('ownerReservations.hold')}
                  value={Number.parseInt(f.holdMinutes, 10) || 0}
                  min={0}
                  max={240}
                  step={15}
                  unit={t('ownerReservations.before')}
                  onChange={(n) => draft.set('holdMinutes', String(n))}
                />
              </SettingRow>
            </View>
          </SectionBody>
        </Section>

        <Section title={t('ownerReservations.deposit')} note={t('ownerReservations.depositNote')}>
          <SectionBody>
            <View style={styles.stack}>
              <Segmented
                label={t('ownerReservations.depositHow')}
                value={f.depositMode}
                onChange={(mode) => draft.set('depositMode', mode)}
                options={MODES.map((id) => ({ id, label: t(`ownerReservations.mode.${id}`) }))}
              />
              {f.depositMode !== 'off' ? (
                <SettingRow
                  label={t(
                    f.depositMode === 'per_guest'
                      ? 'ownerReservations.amountGuest'
                      : 'ownerReservations.amountBooking',
                  )}
                  error={error('amount')}
                >
                  <MoneyInput
                    label={t(
                      f.depositMode === 'per_guest'
                        ? 'ownerReservations.amountGuest'
                        : 'ownerReservations.amountBooking',
                    )}
                    currency={symbol}
                    value={f.depositAmount}
                    onChange={(text) => draft.set('depositAmount', text)}
                    placeholder="50"
                  />
                </SettingRow>
              ) : null}
              {example !== null ? (
                <Text variant="caption" style={{ color: theme.meta }}>
                  {t('ownerReservations.example', { count: EXAMPLE_PARTY, amount: money(example) })}
                </Text>
              ) : null}
            </View>
          </SectionBody>
        </Section>
      </DeskWait>
    </OwnerPage>
  );
}

const styles = StyleSheet.create({
  stack: { gap: tokens.space[2] },
});
