import { signedInMock } from './testOwner';

test("Mama's Kitchen's sample tables have areas and seat counts", async () => {
  const { api } = await signedInMock();
  const { id } = await api.getVenue('mamas-kitchen');
  const { items } = await api.ownerListTables(id);
  expect(items.every((table) => typeof table.area === 'string')).toBe(true);
  expect(items.every((table) => typeof table.seats === 'number')).toBe(true);
});

test('the owner changes a table name, area and seats', async () => {
  const { api } = await signedInMock();
  const { id } = await api.getVenue('mamas-kitchen');
  const [first] = (await api.ownerListTables(id)).items;
  const saved = await api.ownerUpdateTable(id, first!.id, {
    label: 'Window',
    area: 'Terrace',
    seats: 6,
  });
  expect(saved).toMatchObject({ id: first!.id, label: 'Window', area: 'Terrace', seats: 6 });
  const again = (await api.ownerListTables(id)).items.find((table) => table.id === first!.id);
  expect(again).toMatchObject({ label: 'Window', area: 'Terrace', seats: 6 });
});

test('null clears an area or seat count; a missing field keeps it', async () => {
  const { api } = await signedInMock();
  const { id } = await api.getVenue('mamas-kitchen');
  const [first] = (await api.ownerListTables(id)).items;
  const saved = await api.ownerUpdateTable(id, first!.id, { area: null });
  expect(saved.area).toBeNull();
  expect(saved.seats).toBe(first!.seats);
});

test('an unknown table is 404 and a waiter may not change tables', async () => {
  const { api } = await signedInMock();
  const { id } = await api.getVenue('mamas-kitchen');
  await expect(api.ownerUpdateTable(id, 'tbl_nope', { seats: 2 })).rejects.toMatchObject({
    status: 404,
  });
  const waiter = (await signedInMock(Date.now(), '+233240000002')).api;
  const [first] = (await waiter.ownerListTables(id)).items;
  await expect(waiter.ownerUpdateTable(id, first!.id, { seats: 2 })).rejects.toMatchObject({
    status: 403,
  });
});

test('reservation settings save on the venue and come back', async () => {
  const { api } = await signedInMock();
  const { id } = await api.getVenue('mamas-kitchen');
  expect((await api.ownerGetVenue(id)).reservations).toBeUndefined();
  const settings = {
    defaultMinutes: 120,
    holdMinutes: 45,
    deposit: { mode: 'per_guest' as const, amountPesewas: 5000 },
  };
  await api.ownerUpdateVenue(id, { reservations: settings });
  expect((await api.ownerGetVenue(id)).reservations).toEqual(settings);
});
