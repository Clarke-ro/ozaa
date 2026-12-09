import type { ApiClient } from '@/lib/api/client';
import { ApiError } from '@/lib/api/errors';
import type { Reservation, ReservationInput } from '@/lib/api/types';
import {
  bookingTiming,
  canMove,
  depositFor,
  reservationSettingsOf,
  tableTaken,
  venueDay,
  type ReservationMove,
} from '@/lib/reservations';
import type { MockContext } from './mockContext';
import { staffRole } from './mockRules';
import { floorFor } from './ownerDesk';
import { timeZoneOf, type MockReservation } from './reservationSeed';
import { nextId } from './world';

/**
 * Mock calls: table bookings (BUILD.md 9b.4), as the contract says. Owners, managers and waiters
 * only; refunds owners and managers. The deposit comes from the venue's settings.
 */
export function mockOwnerReservationCalls(ctx: MockContext) {
  const { world, tokens, now, gate } = ctx;
  const allow = (who: readonly string[] = ['owner', 'manager', 'waiter']) => {
    const role = staffRole(world, tokens);
    if (!role || !who.includes(role))
      throw new ApiError(403, 'forbidden', 'Your role cannot see bookings');
  };
  const find = (venueId: string, id: string) => {
    const row = world.reservations.find((r) => r.id === id && r.venueId === venueId);
    if (!row) throw new ApiError(404, 'not_found', 'Booking not found');
    return row;
  };
  const must = (row: MockReservation, move: ReservationMove) => {
    if (!canMove(row.status, move)) throw new ApiError(409, 'not_booked', 'This booking is closed');
  };
  const checkTable = (venueId: string, row: Omit<MockReservation, 'id'> & { id?: string }) => {
    const others = world.reservations.filter((r) => r.venueId === venueId);
    if (tableTaken(row, others, row.id))
      throw new ApiError(409, 'table_taken', 'That table is booked then');
  };
  // Every change makes a new row: the old one is never changed in place.
  const save = (next: MockReservation): Reservation => {
    world.reservations = world.reservations.map((r) => (r.id === next.id ? next : r));
    const { venueId: _venue, ...view } = next;
    return view;
  };
  const view = ({ venueId: _venue, ...row }: MockReservation): Reservation => row;

  return {
    async ownerListReservations(venueId, date) {
      await gate();
      allow();
      const zone = timeZoneOf(world, venueId);
      const items = world.reservations
        .filter((r) => r.venueId === venueId && venueDay(Date.parse(r.startsAt), zone) === date)
        .sort((a, b) => a.startsAt.localeCompare(b.startsAt))
        .map(view);
      return { items };
    },
    async ownerCreateReservation(venueId, body: ReservationInput) {
      await gate();
      allow();
      const settings = reservationSettingsOf(world.reservationSettings[venueId]);
      const amount = depositFor(settings.deposit, body.partySize);
      const row: MockReservation = {
        id: nextId(world, 'rsv'),
        venueId,
        tableId: body.tableId ?? null,
        startsAt: body.startsAt,
        durationMinutes: body.durationMinutes ?? settings.defaultMinutes,
        partySize: body.partySize,
        name: body.name,
        phone: body.phone ?? null,
        note: body.note ?? null,
        status: 'booked',
        seatedAt: null,
        deposit:
          amount > 0 ? { amountPesewas: amount, status: 'due', method: null, paidAt: null } : null,
        createdAt: new Date(now()).toISOString(),
      };
      checkTable(venueId, row);
      world.reservations = [...world.reservations, row];
      return view(row);
    },
    async ownerUpdateReservation(venueId, id, body) {
      await gate();
      allow();
      const row = find(venueId, id);
      must(row, 'edit');
      const next = { ...row, ...body };
      checkTable(venueId, next);
      return save(next);
    },
    async ownerCancelReservation(venueId, id) {
      await gate();
      allow();
      const row = find(venueId, id);
      must(row, 'cancel');
      return save({ ...row, status: 'cancelled' });
    },
    async ownerMarkNoShow(venueId, id) {
      await gate();
      allow();
      const row = find(venueId, id);
      must(row, 'no_show');
      if (bookingTiming(row.startsAt, new Date(now())) !== 'late')
        throw new ApiError(409, 'too_early', 'Wait 15 minutes after the time');
      return save({ ...row, status: 'no_show' });
    },
    async ownerSeatReservation(venueId, id, tableId) {
      await gate();
      allow();
      const row = find(venueId, id);
      must(row, 'seat');
      const target = tableId ?? row.tableId;
      if (!target) throw new ApiError(422, 'validation', 'Pick a table');
      const table = floorFor(world, venueId, now()).items.find((t) => t.id === target);
      if (!table) throw new ApiError(404, 'not_found', 'Table not found');
      if (table.status !== 'free')
        throw new ApiError(409, 'table_busy', 'Someone is at that table');
      // Seated guests make the table "seated" on the floor, like a walk-in.
      world.seatedCodes[venueId] = [...(world.seatedCodes[venueId] ?? []), table.code];
      return save({
        ...row,
        tableId: target,
        status: 'seated',
        seatedAt: new Date(now()).toISOString(),
      });
    },
    async ownerRecordDeposit(venueId, id, body) {
      await gate();
      allow();
      const row = find(venueId, id);
      if (row.deposit?.status !== 'due')
        throw new ApiError(409, 'deposit_not_due', 'No deposit is due');
      const paidAt = new Date(now()).toISOString();
      return save({
        ...row,
        deposit: { ...row.deposit, status: 'paid', method: body.method, paidAt },
      });
    },
    async ownerRefundDeposit(venueId, id) {
      await gate();
      allow(['owner', 'manager']);
      const row = find(venueId, id);
      if (row.deposit?.status !== 'paid')
        throw new ApiError(409, 'deposit_not_paid', 'The deposit is not paid');
      return save({ ...row, deposit: { ...row.deposit, status: 'refunded' } });
    },
  } satisfies Partial<ApiClient>;
}
