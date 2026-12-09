import { bookingDraftOf, checkBooking } from './bookingForm';

const venue = { timeZone: 'Africa/Accra', country: 'GH' };
const draft = {
  date: '2026-12-09',
  time: '19:30',
  minutes: '90',
  partySize: '4',
  tableId: 'tbl_1' as string | null,
  name: ' Ama Mensah ',
  phone: '024 123 4567',
  note: ' Window seat ',
};

test('a new booking starts on the picked day, the venue length and a party of 2', () => {
  expect(
    bookingDraftOf(null, { date: '2026-12-09', minutes: 90, timeZone: 'Africa/Accra' }),
  ).toEqual({
    date: '2026-12-09',
    time: '19:00',
    minutes: '90',
    partySize: '2',
    tableId: null,
    name: '',
    phone: '',
    note: '',
  });
});

test('an existing booking fills the form on the venue clock', () => {
  const saved = {
    id: 'rsv_1',
    tableId: 'tbl_3',
    startsAt: '2026-12-09T20:15:00Z',
    durationMinutes: 120,
    partySize: 6,
    name: 'Kofi',
    phone: '+233241234567',
    note: null,
    status: 'booked' as const,
    seatedAt: null,
    deposit: null,
    createdAt: '2026-12-01T10:00:00Z',
  };
  expect(
    bookingDraftOf(saved, { date: '2026-12-09', minutes: 90, timeZone: 'Africa/Lagos' }),
  ).toEqual({
    date: '2026-12-09',
    time: '21:15',
    minutes: '120',
    partySize: '6',
    tableId: 'tbl_3',
    name: 'Kofi',
    phone: '+233241234567',
    note: '',
  });
});

test('a full form becomes what we send, trimmed, with the phone in E.164', () => {
  expect(checkBooking(draft, venue)).toEqual({
    ok: true,
    input: {
      startsAt: '2026-12-09T19:30:00.000Z',
      durationMinutes: 90,
      partySize: 4,
      tableId: 'tbl_1',
      name: 'Ama Mensah',
      phone: '+233241234567',
      note: 'Window seat',
    },
  });
});

test('the phone and note are optional', () => {
  const result = checkBooking({ ...draft, phone: ' ', note: '' }, venue);
  expect(result.ok && result.input.phone).toBeNull();
  expect(result.ok && result.input.note).toBeNull();
});

test.each([
  ['name', { name: '  ' }],
  ['name', { name: 'x'.repeat(61) }],
  ['phone', { phone: '12' }],
  ['party', { partySize: '0' }],
  ['party', { partySize: '31' }],
  ['time', { time: '25:00' }],
  ['time', { time: '7pm' }],
  ['length', { minutes: '20' }],
  ['note', { note: 'x'.repeat(201) }],
])('a bad %s is caught', (field, change) => {
  expect(checkBooking({ ...draft, ...change }, venue)).toEqual({ ok: false, field });
});
