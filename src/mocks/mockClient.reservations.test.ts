import { venueDay } from '@/lib/reservations';
import { signedInMock } from './testOwner';

const TZ = 'Africa/Accra';
// Deterministic midday clock so seeded evening bookings never overlap +10 min test slots after 21:45 UTC.
const NOW = Date.parse('2026-12-10T14:00:00Z');
const today = () => venueDay(NOW, TZ);

async function mama(phone?: string) {
  const { api } = await signedInMock(NOW, phone);
  const { id } = await api.getVenue('mamas-kitchen');
  return { api, id };
}

test("today's sample bookings use made-up names and numbers only", async () => {
  const { api, id } = await mama();
  const { items } = await api.ownerListReservations(id, today());
  expect(items.length).toBeGreaterThanOrEqual(4);
  // Every sample number is in the +233 20 000 0xxx block, which no real phone uses.
  expect(items.every((r) => r.phone === null || r.phone.startsWith('+2332000001'))).toBe(true);
  // Earliest first.
  const times = items.map((r) => r.startsAt);
  expect([...times].sort()).toEqual(times);
});

test('a free table booked soon shows its next booking on the floor, with no name or phone', async () => {
  const { api, id } = await mama();
  const floor = await api.ownerGetFloor(id);
  const booked = floor.items.filter((table) => table.nextBooking);
  expect(booked.length).toBeGreaterThan(0);
  for (const table of booked) {
    expect(Object.keys(table.nextBooking!).sort()).toEqual(
      ['partySize', 'reservationId', 'startsAt', 'status'].sort(),
    );
  }
});

test('add a booking, edit it, then cancel it', async () => {
  const { api, id } = await mama();
  const startsAt = new Date(NOW + 5 * 3600_000).toISOString();
  const made = await api.ownerCreateReservation(id, {
    startsAt,
    partySize: 3,
    tableId: 'tbl_mamas-kitchen_5',
    name: 'Test Guest',
    phone: null,
    note: null,
  });
  expect(made).toMatchObject({ status: 'booked', durationMinutes: 90, deposit: null });
  const edited = await api.ownerUpdateReservation(id, made.id, { partySize: 4 });
  expect(edited.partySize).toBe(4);
  const cancelled = await api.ownerCancelReservation(id, made.id);
  expect(cancelled.status).toBe('cancelled');
  await expect(api.ownerUpdateReservation(id, made.id, { partySize: 2 })).rejects.toMatchObject({
    status: 409,
    code: 'not_booked',
  });
});

test('two bookings at one table and time clash', async () => {
  const { api, id } = await mama();
  const startsAt = new Date(NOW + 6 * 3600_000).toISOString();
  const body = { startsAt, partySize: 2, tableId: 'tbl_mamas-kitchen_5', name: 'A' };
  await api.ownerCreateReservation(id, body);
  await expect(api.ownerCreateReservation(id, { ...body, name: 'B' })).rejects.toMatchObject({
    status: 409,
    code: 'table_taken',
  });
});

test('the deposit comes from the venue settings and staff mark it paid', async () => {
  const { api, id } = await mama();
  await api.ownerUpdateVenue(id, {
    reservations: {
      defaultMinutes: 120,
      holdMinutes: 60,
      deposit: { mode: 'per_guest', amountPesewas: 5000 },
    },
  });
  const made = await api.ownerCreateReservation(id, {
    startsAt: new Date(NOW + 7 * 3600_000).toISOString(),
    partySize: 4,
    name: 'Deposit Guest',
  });
  expect(made.durationMinutes).toBe(120);
  expect(made.deposit).toEqual({ amountPesewas: 20000, status: 'due', method: null, paidAt: null });
  const paid = await api.ownerRecordDeposit(id, made.id, { method: 'cash' });
  expect(paid.deposit).toMatchObject({ status: 'paid', method: 'cash' });
  await expect(api.ownerRecordDeposit(id, made.id, { method: 'cash' })).rejects.toMatchObject({
    code: 'deposit_not_due',
  });
  const back = await api.ownerRefundDeposit(id, made.id);
  expect(back.deposit?.status).toBe('refunded');
});

test('seating a booking makes its table seated on the floor', async () => {
  const { api, id } = await mama();
  const made = await api.ownerCreateReservation(id, {
    startsAt: new Date(NOW + 10 * 60_000).toISOString(),
    partySize: 2,
    tableId: 'tbl_mamas-kitchen_6',
    name: 'Seat Me',
  });
  const seated = await api.ownerSeatReservation(id, made.id);
  expect(seated.status).toBe('seated');
  const table = (await api.ownerGetFloor(id)).items.find((t) => t.code === '6');
  expect(table?.status).not.toBe('free');
});

test('a no-show waits until 15 minutes after the time', async () => {
  const { api, id } = await mama();
  const made = await api.ownerCreateReservation(id, {
    startsAt: new Date(NOW + 30 * 60_000).toISOString(),
    partySize: 2,
    name: 'Early',
  });
  await expect(api.ownerMarkNoShow(id, made.id)).rejects.toMatchObject({ code: 'too_early' });
  const { items } = await api.ownerListReservations(id, today());
  const late = items.find(
    (r) => r.status === 'booked' && Date.parse(r.startsAt) < NOW - 15 * 60_000,
  );
  expect(late).toBeDefined();
  expect((await api.ownerMarkNoShow(id, late!.id)).status).toBe('no_show');
});

test('kitchen staff may not see bookings', async () => {
  const { api, id } = await mama('+233240000003');
  await expect(api.ownerListReservations(id, today())).rejects.toMatchObject({ status: 403 });
});

test('late-evening UTC runs keep Kojo Asante and today sample bookings on today', async () => {
  const lateNight = Date.parse('2026-12-10T22:30:00Z');
  const { api } = await signedInMock(lateNight);
  const { id } = await api.getVenue('mamas-kitchen');
  const { items } = await api.ownerListReservations(id, venueDay(lateNight, TZ));
  expect(items.map((r) => r.name)).toContain('Efua Owusu');
  expect(items.map((r) => r.name)).toContain('Kojo Asante');
});
