import type { Reservation } from '@/lib/api/types';
import { venueDay } from '@/lib/reservations';
import type { World } from './worldTypes';

/** A booking in the mock's memory, with the venue it belongs to. */
export type MockReservation = Reservation & { venueId: string };

const MINUTE = 60_000;
export const MOCK_TIME_ZONE = 'Africa/Accra';

/** The venue's clock, from its opening hours; Accra when it has none. */
export function timeZoneOf(world: World, venueId: string): string {
  const venue = Object.values(world.venues).find((item) => item.id === venueId);
  return venue?.hours?.timezone ?? MOCK_TIME_ZONE;
}

/**
 * Sample bookings for Mama's Kitchen, around now, so the Reservation tab and the plan have
 * something to show: one due soon, one late, one later tonight with a deposit to take, one seated,
 * one cancelled and one tomorrow. Names are made up; numbers are in +233 20 000 01xx, a block no
 * real phone uses (Act 843: no real personal data in samples).
 */
export function seedReservations(world: World, now: number): void {
  const mama = world.venues['mamas-kitchen'];
  if (!mama) return;
  const at = (minutes: number) => new Date(now + minutes * MINUTE).toISOString();
  // Africa/Accra is UTC+0 all year; keep today's sample bookings on today's calendar day even
  // when tests run after 20:00 UTC (otherwise at(+240) rolls Kojo Asante into tomorrow).
  const dayStart = Date.parse(`${venueDay(now, MOCK_TIME_ZONE)}T00:00:00Z`);
  const todayAt = (minutes: number, latestMinute = 23 * 60 + 50) => {
    const clamped = Math.min(
      Math.max(now + minutes * MINUTE, dayStart + MINUTE),
      dayStart + latestMinute * MINUTE,
    );
    return new Date(clamped).toISOString();
  };
  const table = (code: string) => `tbl_mamas-kitchen_${code}`;
  const base = { venueId: mama.id, durationMinutes: 90, note: null, seatedAt: null, deposit: null };
  const rows: MockReservation[] = [
    {
      ...base,
      id: 'rsv_m1',
      tableId: table('1'),
      startsAt: todayAt(40, 23 * 60 + 15),
      partySize: 6,
      name: 'Efua Owusu',
      phone: '+233200000101',
      status: 'booked',
      note: 'Birthday',
      createdAt: at(-2880),
    },
    {
      ...base,
      id: 'rsv_m2',
      tableId: table('2'),
      startsAt: todayAt(-20),
      partySize: 2,
      name: 'Adwoa Sarpong',
      phone: '+233200000102',
      status: 'booked',
      createdAt: at(-1440),
    },
    {
      ...base,
      id: 'rsv_m3',
      tableId: table('6'),
      startsAt: todayAt(150, 23 * 60 + 25),
      partySize: 7,
      name: 'Yaw Boateng',
      phone: '+233200000103',
      status: 'booked',
      createdAt: at(-600),
      deposit: { amountPesewas: 35000, status: 'paid', method: 'momo_merchant', paidAt: at(-590) },
    },
    {
      ...base,
      id: 'rsv_m4',
      tableId: table('8'),
      startsAt: todayAt(240, 23 * 60 + 45),
      partySize: 2,
      name: 'Kojo Asante',
      phone: null,
      status: 'booked',
      createdAt: at(-60),
      deposit: { amountPesewas: 10000, status: 'due', method: null, paidAt: null },
    },
    {
      ...base,
      id: 'rsv_m5',
      tableId: table('7'),
      startsAt: todayAt(-35),
      partySize: 8,
      name: 'Akua Darko',
      phone: '+233200000105',
      status: 'seated',
      seatedAt: at(-30),
      createdAt: at(-4320),
    },
    {
      ...base,
      id: 'rsv_m6',
      tableId: table('5'),
      startsAt: todayAt(180, 23 * 60 + 35),
      partySize: 4,
      name: 'Nana Ama Addo',
      phone: '+233200000106',
      status: 'cancelled',
      createdAt: at(-1500),
    },
    {
      ...base,
      id: 'rsv_m7',
      tableId: table('1'),
      startsAt: at(24 * 60),
      partySize: 4,
      name: 'Kwame Ofori',
      phone: '+233200000107',
      status: 'booked',
      createdAt: at(-300),
    },
  ];
  world.reservations.push(...rows);
}

/**
 * What the floor shows of a table's bookings today (FloorTable.nextBooking): the one seated
 * there now, else the next one still to come. Time, size and status only: no name or phone.
 */
export function nextBookingFor(world: World, venueId: string, tableId: string, now: number) {
  const zone = timeZoneOf(world, venueId);
  const today = venueDay(now, zone);
  const mine = world.reservations.filter(
    (r) =>
      r.venueId === venueId &&
      r.tableId === tableId &&
      venueDay(Date.parse(r.startsAt), zone) === today,
  );
  const seated = mine.find((r) => r.status === 'seated');
  const next = mine
    .filter(
      (r) => r.status === 'booked' && Date.parse(r.startsAt) + r.durationMinutes * MINUTE > now,
    )
    .sort((a, b) => a.startsAt.localeCompare(b.startsAt))[0];
  const pick = seated ?? next;
  if (!pick) return null;
  return {
    reservationId: pick.id,
    startsAt: pick.startsAt,
    partySize: pick.partySize,
    status: pick.status as 'booked' | 'seated',
  };
}
