import type { ApiClient } from './client';
import type { HttpContext } from './httpContext';

const BASE = '/owner/venues/{venueId}/reservations/{reservationId}' as const;

/** Bookings (BUILD.md 9b.4). Search is done in the app: the day's list holds the phones. */
export function httpOwnerReservationCalls({ client, headers, ok }: HttpContext) {
  const path = (venueId: string, reservationId: string) => ({ path: { venueId, reservationId } });
  return {
    ownerListReservations: (venueId, date) =>
      ok(
        client.GET('/owner/venues/{venueId}/reservations', {
          params: { path: { venueId }, query: { date } },
          headers: headers('access'),
        }),
      ),
    ownerCreateReservation: (venueId, body, call) =>
      ok(
        client.POST('/owner/venues/{venueId}/reservations', {
          body,
          params: {
            path: { venueId },
            header: { 'Idempotency-Key': call?.idempotencyKey ?? '' },
          },
          headers: headers('access', call),
        }),
      ),
    ownerUpdateReservation: (venueId, id, body) =>
      ok(client.PATCH(BASE, { body, params: path(venueId, id), headers: headers('access') })),
    ownerCancelReservation: (venueId, id) =>
      ok(client.POST(`${BASE}/cancel`, { params: path(venueId, id), headers: headers('access') })),
    ownerMarkNoShow: (venueId, id) =>
      ok(client.POST(`${BASE}/no-show`, { params: path(venueId, id), headers: headers('access') })),
    ownerSeatReservation: (venueId, id, tableId) =>
      ok(
        client.POST(`${BASE}/seat`, {
          body: tableId ? { tableId } : {},
          params: path(venueId, id),
          headers: headers('access'),
        }),
      ),
    ownerRecordDeposit: (venueId, id, body, call) =>
      ok(
        client.POST(`${BASE}/deposit`, {
          body,
          params: {
            ...path(venueId, id),
            header: { 'Idempotency-Key': call?.idempotencyKey ?? '' },
          },
          headers: headers('access', call),
        }),
      ),
    ownerRefundDeposit: (venueId, id) =>
      ok(
        client.POST(`${BASE}/deposit/refund`, {
          params: path(venueId, id),
          headers: headers('access'),
        }),
      ),
  } satisfies Partial<ApiClient>;
}
