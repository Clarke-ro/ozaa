import type { OnlineOrdering } from '@/lib/api/types';
import { onlineOrderingOf } from '@/lib/onlineOrdering';
import { orderMode } from './orderMode';

const settings = (pickup: boolean, delivery: boolean, enabled = true): OnlineOrdering => {
  const base = onlineOrderingOf(null);
  return {
    enabled,
    pickup: { ...base.pickup, enabled: pickup },
    delivery: { ...base.delivery, enabled: delivery },
  };
};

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
