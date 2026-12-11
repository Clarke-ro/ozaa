import { DEMO_TABLE_KEY } from './demo';
import { signedInMock } from './testOwner';

/** A guest at table 12 and one on the menu link, at a venue that may send table orders on. */
async function guests(toKitchen: boolean) {
  const { api, setGuest } = await signedInMock();
  const venue = await api.getVenue('mamas-kitchen');
  await api.ownerUpdateVenue(venue.id, {
    tableOrdersToKitchen: toKitchen,
    onlineOrdering: {
      enabled: true,
      pickup: { enabled: true, prepMinutes: 20 },
      delivery: { enabled: false, minimumFeePesewas: 0, feePerKmPesewas: 0, maxDistanceKm: 5 },
    },
  });
  const dish = (await api.getMenu('mamas-kitchen')).items[0]!;
  const order = async (tableCode: string | undefined, extra: object = {}) => {
    const session = await api.createGuestSession({
      venueSlug: 'mamas-kitchen',
      tableCode,
      tableKey: tableCode ? DEMO_TABLE_KEY : undefined,
    });
    setGuest(session.guestToken);
    return api.createOrder(
      {
        clientOrderId: crypto.randomUUID(),
        lines: [{ menuItemId: dish.id, quantity: 1 }],
        ...extra,
      },
      { idempotencyKey: crypto.randomUUID() },
    );
  };
  return { api, venue, order };
}

test('the setting is off unless the owner turns it on, and saving it sticks', async () => {
  const { api, venue } = await guests(false);
  expect((await api.ownerGetVenue(venue.id)).tableOrdersToKitchen).toBe(false);
  await api.ownerUpdateVenue(venue.id, { tableOrdersToKitchen: true });
  expect((await api.ownerGetVenue(venue.id)).tableOrdersToKitchen).toBe(true);
});

test('with it off, a table order is New until someone accepts it', async () => {
  const { order } = await guests(false);
  expect((await order('12')).status).toBe('received');
});

test('with it on, a table order goes straight to the kitchen; pickup still waits', async () => {
  const { order } = await guests(true);
  expect((await order('12')).status).toBe('accepted');
  const contact = { name: 'Esi', phone: '+233241234567' };
  const pickup = await order(undefined, { fulfilment: { type: 'pickup', contact } });
  expect(pickup.status).toBe('received');
});
