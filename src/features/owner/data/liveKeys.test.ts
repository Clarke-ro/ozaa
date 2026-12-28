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

  it('activity refreshes the log book only', () => {
    expect(liveKeys('activity', 'ven_1')).toEqual([ownerKeys.activity('ven_1')]);
  });

  it('ready refreshes everything once, with no repeats', () => {
    const keys = liveKeys('ready', 'ven_1').map((key) => JSON.stringify(key));
    expect(new Set(keys).size).toBe(keys.length);
    expect(keys).toEqual(
      expect.arrayContaining(
        [
          ownerKeys.orders('ven_1'),
          ownerKeys.liveOrders('ven_1'),
          ownerKeys.floor('ven_1'),
          ownerKeys.dashboard('ven_1'),
          ownerKeys.activity('ven_1'),
        ].map((key) => JSON.stringify(key)),
      ),
    );
  });
});
