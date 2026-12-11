import { signedInMock } from './testOwner';
import { DEMO_TABLE_KEY } from './demo';

test('undo sends a ready order back to cooking and clears readyAt', async () => {
  const { api, setGuest } = await signedInMock();
  const dish = (await api.getMenu('mamas-kitchen')).items[0]!;
  const session = await api.createGuestSession({
    venueSlug: 'mamas-kitchen',
    tableCode: '12',
    tableKey: DEMO_TABLE_KEY,
  });
  setGuest(session.guestToken);
  const order = await api.createOrder(
    { clientOrderId: crypto.randomUUID(), lines: [{ menuItemId: dish.id, quantity: 1 }] },
    { idempotencyKey: crypto.randomUUID() },
  );
  for (const status of ['accepted', 'preparing', 'ready'] as const) {
    await api.ownerSetOrderStatus(order.id, { status });
  }
  const undone = await api.ownerSetOrderStatus(order.id, { status: 'preparing' });
  expect(undone.status).toBe('preparing');
  expect(undone.readyAt ?? null).toBeNull();
  await api.ownerSetOrderStatus(order.id, { status: 'ready' });
  await api.ownerSetOrderStatus(order.id, { status: 'served' });
  await expect(api.ownerSetOrderStatus(order.id, { status: 'preparing' })).rejects.toThrow();
});
