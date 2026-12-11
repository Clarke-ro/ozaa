import type { LiveState } from '@/lib/live/pollMs';
import type { VenueEventKind } from '@/lib/api/types';
import { createMockApi } from './mockClient';
import { DEMO_TABLE_KEY } from './demo';

let clock = Date.parse('2026-12-08T12:00:00Z');

/** A mock signed in as `phone`, on a clock the test moves, watching Mama's Kitchen. */
async function watching(phone = '+233240000001') {
  let access: string | null = null;
  let guest: string | null = null;
  const { api, auth } = createMockApi({
    now: () => clock,
    tokens: { guest: () => guest, access: () => access },
  });
  await auth.sendCode(phone);
  await auth.verifyCode('123456');
  access = await auth.getToken();
  const { id } = await api.getVenue('mamas-kitchen');
  const kinds: VenueEventKind[] = [];
  const states: LiveState[] = [];
  const stop = api.ownerWatchVenue(id, {
    onEvent: (event) => kinds.push(event.kind),
    onState: (state) => states.push(state),
  });
  await jest.advanceTimersByTimeAsync(0);
  return { api, id, kinds, states, stop, setGuest: (token: string) => (guest = token) };
}

async function guestOrder(
  api: Awaited<ReturnType<typeof watching>>['api'],
  setGuest: (t: string) => void,
) {
  const dish = (await api.getMenu('mamas-kitchen')).items[0]!;
  const session = await api.createGuestSession({
    venueSlug: 'mamas-kitchen',
    tableCode: '12',
    tableKey: DEMO_TABLE_KEY,
  });
  setGuest(session.guestToken);
  return api.createOrder(
    { clientOrderId: crypto.randomUUID(), lines: [{ menuItemId: dish.id, quantity: 1 }] },
    { idempotencyKey: crypto.randomUUID() },
  );
}

beforeEach(() => {
  jest.useFakeTimers();
  clock = Date.parse('2026-12-08T12:00:00Z');
});
afterEach(() => jest.useRealTimers());

test('sends ready first and goes live', async () => {
  const { kinds, states, stop } = await watching();
  expect(states).toEqual(['connecting', 'live']);
  expect(kinds).toEqual(['ready']);
  stop();
});

test('a new guest order nudges orders and the bell', async () => {
  const { api, kinds, stop, setGuest } = await watching();
  await guestOrder(api, setGuest);
  expect(kinds).toEqual(['ready', 'orders', 'notifications']);
  stop();
});

test('a staff move nudges orders', async () => {
  const { api, kinds, stop, setGuest } = await watching();
  const order = await guestOrder(api, setGuest);
  kinds.length = 0;
  await api.ownerSetOrderStatus(order.id, { status: 'accepted' });
  expect(kinds).toContain('orders');
  stop();
});

test('an order that moves by itself nudges orders when its stage changes', async () => {
  const { api, kinds, stop, setGuest } = await watching();
  await guestOrder(api, setGuest);
  kinds.length = 0;
  // The mock accepts a guest order 10 s after it arrives (mockRules.ts).
  clock += 5_000;
  await jest.advanceTimersByTimeAsync(5_000);
  expect(kinds).not.toContain('orders');
  clock += 6_000;
  await jest.advanceTimersByTimeAsync(6_000);
  expect(kinds.filter((kind) => kind === 'orders')).toHaveLength(1);
  stop();
});

test('a waiter call nudges waiterCalls; kitchen staff never get it', async () => {
  const owner = await watching();
  const kitchen = await watching('+233240000003');
  const session = await owner.api.createGuestSession({
    venueSlug: 'mamas-kitchen',
    tableCode: '9',
    tableKey: DEMO_TABLE_KEY,
  });
  owner.setGuest(session.guestToken);
  await owner.api.callWaiter({ reason: 'water' }, { idempotencyKey: 'live-call' });
  expect(owner.kinds).toContain('waiterCalls');
  // Each mock is its own world, so the kitchen check uses the kitchen's own guest.
  const theirs = await kitchen.api.createGuestSession({
    venueSlug: 'mamas-kitchen',
    tableCode: '9',
    tableKey: DEMO_TABLE_KEY,
  });
  kitchen.setGuest(theirs.guestToken);
  await kitchen.api.callWaiter({ reason: 'water' }, { idempotencyKey: 'live-call-k' });
  expect(kitchen.kinds).not.toContain('waiterCalls');
  owner.stop();
  kitchen.stop();
});

test('after stop, nothing more arrives', async () => {
  const { api, kinds, stop, setGuest } = await watching();
  stop();
  await guestOrder(api, setGuest);
  clock += 20_000;
  await jest.advanceTimersByTimeAsync(20_000);
  expect(kinds).toEqual(['ready']);
});
