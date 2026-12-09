import * as Crypto from 'expo-crypto';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { api } from '@/lib/api';
import { ApiError } from '@/lib/api/errors';
import type { ManualPaymentMethod, Reservation, ReservationInput } from '@/lib/api/types';
import { ownerKeys } from '../../../data/keys';
import { toast } from '../../../kit';

// Problem codes the booking calls send (api/openapi.yaml), each with its own plain message.
const KNOWN = new Set([
  'table_taken',
  'table_busy',
  'not_booked',
  'too_early',
  'deposit_not_due',
  'deposit_not_paid',
]);

export type BookingChange =
  | { kind: 'create'; input: ReservationInput }
  | { kind: 'update'; id: string; input: ReservationInput }
  | { kind: 'cancel' | 'noShow' | 'refund'; id: string }
  | { kind: 'seat'; id: string; tableId?: string }
  | { kind: 'deposit'; id: string; method: ManualPaymentMethod };

function send(venueId: string, change: BookingChange): Promise<Reservation> {
  switch (change.kind) {
    case 'create':
      return api.ownerCreateReservation(venueId, change.input, {
        idempotencyKey: Crypto.randomUUID(),
      });
    case 'update':
      return api.ownerUpdateReservation(venueId, change.id, change.input);
    case 'cancel':
      return api.ownerCancelReservation(venueId, change.id);
    case 'noShow':
      return api.ownerMarkNoShow(venueId, change.id);
    case 'refund':
      return api.ownerRefundDeposit(venueId, change.id);
    case 'seat':
      return api.ownerSeatReservation(venueId, change.id, change.tableId);
    case 'deposit':
      return api.ownerRecordDeposit(
        venueId,
        change.id,
        { method: change.method },
        {
          idempotencyKey: Crypto.randomUUID(),
        },
      );
  }
}

/**
 * One day's bookings, and every change to them. A change refreshes the list and the floor.
 * `load` is false until someone opens the Reservation tab, so Manage tables asks for nobody's
 * name or phone until it needs them (and works on a server without bookings yet).
 */
export function useReservations(venueId: string, date: string, onDone: () => void, load: boolean) {
  const { t } = useTranslation();
  const client = useQueryClient();
  const list = useQuery({
    queryKey: ownerKeys.reservations(venueId, date),
    queryFn: () => api.ownerListReservations(venueId, date),
    enabled: Boolean(venueId && date && load),
  });
  const change = useMutation({
    mutationFn: (next: BookingChange) => send(venueId, next),
    onSuccess: (_saved, next) => {
      onDone();
      toast.success(t(`ownerBookings.done.${next.kind}`));
      void client.invalidateQueries({ queryKey: ['owner-reservations', venueId] });
      void client.invalidateQueries({ queryKey: ownerKeys.floor(venueId) });
    },
    onError: (error) => {
      const code = error instanceof ApiError && KNOWN.has(error.code) ? error.code : null;
      toast.error(code ? t(`ownerBookings.err.${code}`) : t('ownerKit.saveFailed'));
    },
  });
  return { list, change };
}
