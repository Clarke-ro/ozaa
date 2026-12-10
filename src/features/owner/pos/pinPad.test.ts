import type { MenuItem } from '@/lib/api/types';
import { isPinComplete, pickFeaturedDish, pressPinKey } from './pinPad';

const dish = (overrides: Partial<MenuItem>): MenuItem => ({
  id: 'item_1',
  categoryId: 'cat_1',
  name: { en: 'Jollof Rice' },
  description: { en: 'Smoky party jollof' },
  pricePesewas: 6500,
  available: true,
  dietary: [],
  badges: [],
  modifierGroups: [],
  ...overrides,
});

describe('pressPinKey & isPinComplete', () => {
  it('appends digits up to 4, supports back and clear, and ignores extra digits', () => {
    let pin = '';
    pin = pressPinKey(pin, '4');
    pin = pressPinKey(pin, '8');
    pin = pressPinKey(pin, '2');
    expect(isPinComplete(pin)).toBe(false);
    pin = pressPinKey(pin, '1');
    expect(pin).toBe('4821');
    expect(isPinComplete(pin)).toBe(true);
    // 5th digit is ignored
    expect(pressPinKey(pin, '9')).toBe('4821');
    // Back removes last digit
    expect(pressPinKey(pin, 'back')).toBe('482');
    // Clear empties
    expect(pressPinKey(pin, 'clear')).toBe('');
  });
});

describe('pickFeaturedDish', () => {
  const NOW = Date.parse('2026-11-16T12:00:00Z');
  const photo = { url: 'https://cdn.cravins.app/dish.jpg', width: 800, height: 800 };

  it('prefers available chef_pick with photo over popular and plain dishes', () => {
    const plain = dish({ id: 'a', photo });
    const pop = dish({ id: 'b', badges: ['popular'], photo });
    const chef = dish({ id: 'c', badges: ['chef_pick'], photo });
    expect(pickFeaturedDish([plain, pop, chef], NOW)?.id).toBe('c');
  });

  it('skips sold-out and hidden dishes', () => {
    const soldOut = dish({ id: 'a', badges: ['chef_pick'], photo, available: false });
    const hidden = dish({ id: 'b', badges: ['popular'], photo, hidden: true });
    const ok = dish({ id: 'c', photo });
    expect(pickFeaturedDish([soldOut, hidden, ok], NOW)?.id).toBe('c');
  });

  it('returns null when no dishes are available', () => {
    expect(pickFeaturedDish([], NOW)).toBeNull();
  });
});
