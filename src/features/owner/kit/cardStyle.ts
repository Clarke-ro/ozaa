import type { ViewStyle } from 'react-native';
import { cardSurface } from '@/ui/cardSurface';
import type { Theme } from '@/ui/theme';

/**
 * The one card look in the owner app (Analytics Panel benchmark): white/dark card on the canvas,
 * a 1 px line edge, 16 px continuous corners and no shadow. Delegates directly to `cardSurface`.
 */
export function cardStyle(theme: Theme): ViewStyle {
  return cardSurface(theme, 'flat');
}
