import { signedInMock } from './testOwner';
import { DEMO_TABLE_KEY } from './demo';

test('new orders, shift notes, and filters work in the mock Restaurant Log Book', async () => {
  let clock = Date.parse('2026-12-08T12:00:00Z');
  const { api, setGuest } = await signedInMock(clock);
  const { id } = await api.getVenue('mamas-kitchen');

  // Seeded log book has entries across all 9 domains
  const initial = await api.ownerListActivityLog(id);
  expect(initial.items.length).toBeGreaterThanOrEqual(10);
  expect(Object.keys(initial.countsByCategory).length).toBe(9);

  // Guest places an order -> logged immediately
  const session = await api.createGuestSession({
    venueSlug: 'mamas-kitchen',
    tableCode: '9',
    tableKey: DEMO_TABLE_KEY,
  });
  setGuest(session.guestToken);
  const menu = await api.getMenu('mamas-kitchen');
  const order = await api.createOrder(
    { clientOrderId: 'ord-a1', lines: [{ menuItemId: menu.items[0]!.id, quantity: 1 }] },
    { idempotencyKey: 'ord-a1' },
  );

  const afterOrder = await api.ownerListActivityLog(id, { category: 'order' });
  expect(afterOrder.items.some((item) => item.target?.id === order.id)).toBe(true);

  // Creating a shift note appears at the top
  const created = await api.ownerCreateShiftNote(id, {
    kind: 'handover',
    note: 'Evening cash float verified.',
  });
  expect(created.category).toBe('shift');
  expect(created.action).toBe('shift.handover');

  const searched = await api.ownerListActivityLog(id, { q: 'float verified' });
  expect(searched.items[0]?.id).toBe(created.id);

  // Cursor pagination returns distinct pages
  const p1 = await api.ownerListActivityLog(id, { limit: 3 });
  expect(p1.items).toHaveLength(3);
  expect(p1.nextCursor).toBeTruthy();
  const p2 = await api.ownerListActivityLog(id, { limit: 3, cursor: p1.nextCursor! });
  expect(p2.items).toHaveLength(3);
  expect(p2.items.some((row) => p1.items.some((a) => a.id === row.id))).toBe(false);
});

test('role visibility restricts kitchen staff to shift, order, menu and stock', async () => {
  const kitchen = await signedInMock(Date.now(), '+233240000003');
  const { id } = await kitchen.api.getVenue('mamas-kitchen');
  const list = await kitchen.api.ownerListActivityLog(id);
  const allowed = new Set(['shift', 'order', 'menu', 'stock']);
  expect(list.items.every((item) => allowed.has(item.category))).toBe(true);
  expect(list.countsByCategory.settings).toBeUndefined();
});

test('profile changes come back on getMe; a new phone needs the code first', async () => {
  const { api, auth } = await signedInMock();
  await api.updateMyProfile({
    lastName: 'Owusu',
    prefs: {
      language: 'en',
      appearance: 'dark',
      soundForNewOrders: false,
    },
  });
  const me = await api.getMe();
  expect(me).toMatchObject({
    lastName: 'Owusu',
    prefs: { appearance: 'dark', soundForNewOrders: false },
  });
  await auth.sendPhoneChangeCode('+233249998877');
  await expect(auth.confirmPhoneChange('000000')).rejects.toMatchObject({ status: 401 });
  await auth.confirmPhoneChange('123456');
  expect((await api.getMe()).phone).toBe('+233249998877');
});
