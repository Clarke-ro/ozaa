import { describeHours, hoursBox, timeAgo, todayHours, type OpeningHours } from './time';

const daily = (opens: string, closes: string): OpeningHours => ({
  timezone: 'Africa/Accra',
  weekly: Array.from({ length: 7 }, () => [{ opens, closes }]),
});

test('says open until the closing hour', () => {
  const label = describeHours(daily('09:00', '22:00'), new Date('2026-10-31T18:00:00Z'));
  expect(label).toEqual({ open: true, text: 'Open now · until 10 PM' });
});

test('says when a closed venue opens next', () => {
  const label = describeHours(daily('09:00', '22:00'), new Date('2026-10-31T23:30:00Z'));
  expect(label.open).toBe(false);
  expect(label.text).toBe('Closed · opens Sunday 9 AM');
});

test('treats an empty day as closed', () => {
  const hours = daily('09:00', '22:00');
  hours.weekly[5] = [];
  const label = describeHours(hours, new Date('2026-10-31T12:00:00Z'));
  expect(label.text).toBe('Closed · opens Sunday 9 AM');
});

describe('hoursBox', () => {
  test('open: "Open" over "until 10 PM"', () => {
    expect(hoursBox(daily('09:00', '22:00'), new Date('2026-10-31T18:00:00Z'))).toEqual({
      open: true,
      title: 'Open',
      detail: 'until 10 PM',
    });
  });
  test('closed: "Closed" over when it opens next', () => {
    expect(hoursBox(daily('09:00', '22:00'), new Date('2026-10-31T23:30:00Z'))).toEqual({
      open: false,
      title: 'Closed',
      detail: 'opens Sunday 9 AM',
    });
  });
  test('closed with no hours at all: no second line', () => {
    const hours: OpeningHours = { timezone: 'Africa/Accra', weekly: [[], [], [], [], [], [], []] };
    expect(hoursBox(hours, new Date('2026-10-31T12:00:00Z'))).toEqual({
      open: false,
      title: 'Closed',
      detail: null,
    });
  });
});

describe('timeAgo', () => {
  const now = Date.parse('2026-11-02T12:00:00Z');
  const ago = (ms: number) => new Date(now - ms).toISOString();
  // A stand-in for i18next's t: returns the key and count so the test checks which line is used.
  const t = (key: string, vars?: { count?: number }) =>
    vars?.count == null ? key : `${key}:${vars.count}`;

  it('says "just now" under a minute', () => {
    expect(timeAgo(ago(20_000), now, t)).toBe('time.now');
  });

  it('uses minutes, then hours, then days', () => {
    expect(timeAgo(ago(5 * 60_000), now, t)).toBe('time.minutesAgo:5');
    expect(timeAgo(ago(3 * 3_600_000), now, t)).toBe('time.hoursAgo:3');
    expect(timeAgo(ago(2 * 86_400_000), now, t)).toBe('time.daysAgo:2');
  });

  it('never goes negative when the phone clock is behind', () => {
    expect(timeAgo(ago(-60_000), now, t)).toBe('time.now');
  });
});

describe('todayHours', () => {
  // 2026-10-31 is a Saturday (index 5).
  const saturday = new Date('2026-10-31T08:00:00Z');

  test("gives today's opening hours", () => {
    expect(todayHours(daily('09:00', '22:00'), saturday)).toBe('9 AM – 10 PM');
  });

  test('joins a split day', () => {
    const hours = daily('09:00', '22:00');
    hours.weekly[5] = [
      { opens: '07:30', closes: '11:00' },
      { opens: '17:00', closes: '23:00' },
    ];
    expect(todayHours(hours, saturday)).toBe('7:30 AM – 11 AM, 5 PM – 11 PM');
  });

  test('says closed on a day with no hours or a closed exception', () => {
    const hours = daily('09:00', '22:00');
    hours.weekly[5] = [];
    expect(todayHours(hours, saturday)).toBe('Closed today');
    expect(
      todayHours(
        { ...daily('09:00', '22:00'), exceptions: [{ date: '2026-10-31', closed: true }] },
        saturday,
      ),
    ).toBe('Closed today');
  });
});
