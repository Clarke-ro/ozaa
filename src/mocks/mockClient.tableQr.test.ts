import { env } from '@/lib/env';
import { DEMO_TABLE_KEY } from './demo';
import { ownerApi, signedInMock } from './testOwner';

const keyIn = (qrUrl: string | undefined) => new URL(qrUrl ?? '').searchParams.get('k');

// Printed table QR codes must open that table on the site the app runs on, never a domain that
// isn't ours yet (they held https://cravins.app/…, which nobody could open, 2026-11-16).
test("every table QR opens that table, with its key, on the app's own site", async () => {
  const api = await ownerApi();
  const me = await api.getMe();
  const venueId = me.venues[0]?.venueId ?? '';
  const { items } = await api.ownerListTables(venueId);
  expect(items.length).toBeGreaterThan(0);
  for (const table of items) {
    expect(table.qrUrl).toBe(
      `${env.EXPO_PUBLIC_SITE_URL}/mamas-kitchen/t/${table.code}?k=${DEMO_TABLE_KEY}`,
    );
  }
  const added = await api.ownerCreateTables(venueId, { codes: ['41'] });
  expect(added.items[0]?.qrUrl).toMatch(
    new RegExp(`^${env.EXPO_PUBLIC_SITE_URL}/mamas-kitchen/t/41\\?k=[A-Za-z0-9_-]{16,}$`),
  );
});

test('a table visit needs the key; a new key ends the old QR code and its visits', async () => {
  const { api, setGuest } = await signedInMock();
  const { id } = await api.getVenue('mamas-kitchen');
  await expect(
    api.createGuestSession({ venueSlug: 'mamas-kitchen', tableCode: '12' }),
  ).rejects.toMatchObject({ status: 403, code: 'table_key_invalid' });
  const visit = await api.createGuestSession({
    venueSlug: 'mamas-kitchen',
    tableCode: '12',
    tableKey: DEMO_TABLE_KEY,
  });
  setGuest(visit.guestToken);
  await expect(api.getWifi('mamas-kitchen')).resolves.toBeTruthy();

  const table = (await api.ownerListTables(id)).items.find((item) => item.code === '12');
  const fresh = await api.ownerRotateTableKey(id, table!.id);
  const newKey = keyIn(fresh.qrUrl);
  expect(newKey).not.toBe(DEMO_TABLE_KEY);
  await expect(api.getWifi('mamas-kitchen')).rejects.toMatchObject({ status: 401 });
  await expect(
    api.createGuestSession({
      venueSlug: 'mamas-kitchen',
      tableCode: '12',
      tableKey: DEMO_TABLE_KEY,
    }),
  ).rejects.toMatchObject({ status: 403 });
  await expect(
    api.createGuestSession({ venueSlug: 'mamas-kitchen', tableCode: '12', tableKey: newKey ?? '' }),
  ).resolves.toMatchObject({ table: { code: '12' } });
});

test('only owners and managers make a new QR code', async () => {
  const waiter = await signedInMock(Date.now(), '+233240000002');
  const { id } = await waiter.api.getVenue('mamas-kitchen');
  const [first] = (await waiter.api.ownerListTables(id)).items;
  await expect(waiter.api.ownerRotateTableKey(id, first!.id)).rejects.toMatchObject({
    status: 403,
  });
});

test('the Wi-Fi password is for table visits only', async () => {
  const { api, setGuest } = await signedInMock();
  setGuest((await api.createGuestSession({ venueSlug: 'mamas-kitchen' })).guestToken);
  await expect(api.getWifi('mamas-kitchen')).rejects.toMatchObject({ status: 404 });
});

test('a loyalty code is texted to a table visit, not to a bare link visit', async () => {
  const { api, setGuest } = await signedInMock();
  const ask = () => api.requestOtp({ phone: '+233240000099', purpose: 'guest_loyalty' });
  await expect(ask()).rejects.toMatchObject({ status: 401 });
  setGuest((await api.createGuestSession({ venueSlug: 'mamas-kitchen' })).guestToken);
  await expect(ask()).rejects.toMatchObject({ status: 403, code: 'otp_needs_table' });
  const visit = await api.createGuestSession({
    venueSlug: 'mamas-kitchen',
    tableCode: '12',
    tableKey: DEMO_TABLE_KEY,
  });
  setGuest(visit.guestToken);
  await expect(ask()).resolves.toMatchObject({ expiresInSeconds: 300 });
});
