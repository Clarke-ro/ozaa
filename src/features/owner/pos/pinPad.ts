import type { MenuItem } from '@/lib/api/types';
import { isOnGuestMenu, isSoldOut } from '@/lib/dishRules';

export const PIN_LENGTH = 4;

export type PinPadKey =
  '0' | '1' | '2' | '3' | '4' | '5' | '6' | '7' | '8' | '9' | 'clear' | 'back';

/** Pure reducer for the 4-digit counter PIN keypad. */
export function pressPinKey(current: string, key: PinPadKey): string {
  if (key === 'clear') return '';
  if (key === 'back') return current.slice(0, -1);
  if (current.length >= PIN_LENGTH) return current;
  return current + key;
}

export function isPinComplete(pin: string): boolean {
  return /^[0-9]{4}$/.test(pin);
}

/**
 * Picks one featured dish for the POS tablet welcome screen: prefers an available chef_pick or
 * popular dish with a photo, falling back to any available dish with a photo.
 */
export function pickFeaturedDish(items: readonly MenuItem[], now: number): MenuItem | null {
  const ready = items.filter(
    (item) => isOnGuestMenu(item) && item.available && !isSoldOut(item, now),
  );
  const withPhoto = ready.filter((item) => Boolean(item.photo?.url));
  const chef = withPhoto.find((item) => item.badges.includes('chef_pick'));
  if (chef) return chef;
  const popular = withPhoto.find((item) => item.badges.includes('popular'));
  if (popular) return popular;
  return withPhoto[0] ?? ready[0] ?? null;
}
