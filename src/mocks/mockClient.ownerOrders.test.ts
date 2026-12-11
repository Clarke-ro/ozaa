import { ownerApi } from './testOwner';

const now = Date.parse('2026-11-04T12:00:00Z');

test('staff can enter an order by hand, priced like a guest order, with or without a table', async () => {
  const api = await ownerApi(now);
  const { id } = await api.getVenue('mamas-kitchen');
  const dish = (await api.getMenu('mamas-kitchen')).items[0]!;
  const counter = await api.ownerCreateOrder(
    id,
    { clientOrderId: crypto.randomUUID(), lines: [{ menuItemId: dish.id, quantity: 2 }] },
    { idempotencyKey: 'manual-1' },
  );
  expect(counter.tableCode).toBeNull();
  expect(counter.totalPesewas).toBe(dish.pricePesewas * 2);
  expect(counter.status).toBe('received');
  const atTable = await api.ownerCreateOrder(
    id,
    {
      clientOrderId: crypto.randomUUID(),
      tableCode: '7',
      lines: [{ menuItemId: dish.id, quantity: 1 }],
    },
    { idempotencyKey: 'manual-2' },
  );
  expect(atTable.tableCode).toBe('7');
  const listed = await api.ownerListOrders(id);
  expect(listed.items.map((order) => order.id)).toEqual(
    expect.arrayContaining([counter.id, atTable.id]),
  );
});

test('sending the same order twice (a retry) makes one order', async () => {
  const api = await ownerApi(now);
  const { id } = await api.getVenue('mamas-kitchen');
  const dish = (await api.getMenu('mamas-kitchen')).items[0]!;
  const body = {
    clientOrderId: crypto.randomUUID(),
    lines: [{ menuItemId: dish.id, quantity: 1 }],
  };
  const first = await api.ownerCreateOrder(id, body, { idempotencyKey: 'same' });
  const again = await api.ownerCreateOrder(id, body, { idempotencyKey: 'same' });
  expect(again.id).toBe(first.id);
});

test('the date filter keeps orders inside since and before until', async () => {
  const api = await ownerApi(now);
  const { id } = await api.getVenue('mamas-kitchen');
  const all = (await api.ownerListOrders(id)).items;
  expect(all.length).toBeGreaterThan(0);
  const future = await api.ownerListOrders(id, { since: '2026-11-05T00:00:00.000Z' });
  expect(future.items).toEqual([]);
  const window = await api.ownerListOrders(id, {
    since: '2000-01-01T00:00:00Z',
    until: '2100-01-01T00:00:00Z',
  });
  expect(window.items.length).toBe(all.length);
  const changed = await api.ownerListOrders(id, { updatedSince: '2099-01-01T00:00:00.000Z' });
  expect(changed.items).toEqual([]);
  const one = all[0];
  expect(one).toBeTruthy();
  expect((await api.ownerGetOrder(one!.id)).id).toBe(one!.id);
  const open = await api.ownerListOrders(id, { live: true });
  expect(
    open.items.every((order) =>
      ['received', 'accepted', 'preparing', 'ready'].includes(order.status),
    ),
  ).toBe(true);
});

test('an order with no dishes is refused, as the contract says (at least one line)', async () => {
  const api = await ownerApi(now);
  const { id } = await api.getVenue('mamas-kitchen');
  await expect(
    api.ownerCreateOrder(
      id,
      { clientOrderId: crypto.randomUUID(), lines: [] },
      { idempotencyKey: 'manual-empty' },
    ),
  ).rejects.toMatchObject({ status: 400, code: 'validation' });
});

test('staff can create a counter delivery order with contact and address (no GPS pin needed)', async () => {
  const api = await ownerApi(now);
  const { id } = await api.getVenue('mamas-kitchen');
  const dish = (await api.getMenu('mamas-kitchen')).items[0]!;
  const delivered = await api.ownerCreateOrder(
    id,
    {
      clientOrderId: crypto.randomUUID(),
      tableCode: null,
      lines: [{ menuItemId: dish.id, quantity: 1 }],
      fulfilment: {
        type: 'delivery',
        contact: { name: 'Kwame Mensah', phone: '+233245550192' },
        address: 'Oxford St, Osu',
      },
    },
    { idempotencyKey: 'manual-delivery-1' },
  );
  expect(delivered.source).toBe('delivery');
  expect(delivered.tableCode).toBeNull();
  expect(delivered.contact).toEqual({ name: 'Kwame Mensah', phone: '+233245550192' });
  expect(delivered.deliveryAddress).toBe('Oxford St, Osu');
});
