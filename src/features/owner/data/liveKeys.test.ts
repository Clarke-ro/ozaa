import { ownerKeys } from './keys';
import { liveKeys } from './liveKeys';

describe('liveKeys', () => {
  it('orders refreshes the tickets, the chime, the floor and the counts', () => {
    expect(liveKeys('orders', 'ven_1')).toEqual([
      ownerKeys.orders('ven_1'),
      ownerKeys.liveOrders('ven_1'),
      ownerKeys.floor('ven_1'),
      ownerKeys.dashboard('ven_1'),
    ]);
  });

  it('waiterCalls refreshes the calls, the floor and the counts', () => {
    expect(liveKeys('waiterCalls', 'ven_1')).toEqual([
      ownerKeys.calls('ven_1'),
      ownerKeys.floor('ven_1'),
      ownerKeys.dashboard('ven_1'),
    ]);
  });

  it('notifications refreshes the bell only', () => {
    expect(liveKeys('notifications', 'ven_1')).toEqual([ownerKeys.notifications('ven_1')]);
  });

  it('ready refreshes everything once, with no repeats', () => {
    const keys = liveKeys('ready', 'ven_1').map((key) => JSON.stringify(key));
    expect(new Set(keys).size).toBe(keys.length);
    expect(keys).toEqual(
      expect.arrayContaining(
        [
          ownerKeys.orders('ven_1'),
          ownerKeys.liveOrders('ven_1'),
          ownerKeys.calls('ven_1'),
          ownerKeys.floor('ven_1'),
          ownerKeys.dashboard('ven_1'),
          ownerKeys.notifications('ven_1'),
        ].map((key) => JSON.stringify(key)),
      ),
    );
  });
});
