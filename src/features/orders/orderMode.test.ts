import type { OnlineOrdering } from '@/lib/api/types';
import { onlineOrderingOf } from '@/lib/onlineOrdering';
import { modeChoices, orderMode } from './orderMode';

const settings = (pickup: boolean, delivery: boolean, enabled = true): OnlineOrdering => {
  const base = onlineOrderingOf(null);
  return {
    enabled,
    pickup: { ...base.pickup, enabled: pickup },
    delivery: { ...base.delivery, enabled: delivery },
  };
};

describe('modeChoices', () => {
  it('lists what the venue offers, pickup first', () => {
    expect(modeChoices(settings(true, true))).toEqual(['pickup', 'delivery']);
    expect(modeChoices(settings(false, true))).toEqual(['delivery']);
    expect(modeChoices(settings(true, false))).toEqual(['pickup']);
  });

  it('is empty when online ordering is off', () => {
    expect(modeChoices(settings(true, true, false))).toEqual([]);
  });
});

describe('orderMode', () => {
  it('keeps the guest’s choice when both are on', () => {
    expect(orderMode('delivery', settings(true, true))).toBe('delivery');
    expect(orderMode('pickup', settings(true, true))).toBe('pickup');
  });

  it('uses the only one on offer, whatever was chosen', () => {
    expect(orderMode('pickup', settings(false, true))).toBe('delivery');
    expect(orderMode('delivery', settings(true, false))).toBe('pickup');
  });

  it('falls back to pickup when nothing is on', () => {
    expect(orderMode('delivery', settings(false, false))).toBe('pickup');
  });
});
