import type { ViewStyle } from 'react-native';
import { SHADOW_INK } from '@/theme/palette';
import { tokens } from '@/theme/tokens';
import type { Theme } from './theme';

export type CardVariant = 'flat' | 'elevated' | 'wash' | 'selected' | 'alert';

/**
 * The single card surface helper for Cravins (Analytics Panel benchmark):
 * white/dark card surface on the canvas, 1 px line edge, 16 px continuous corners, zero drop
 * shadow in dark mode. Every owner and guest card derives from this helper so themes inherit
 * automatically without per-screen overrides.
 */
export function cardSurface(theme: Theme, variant: CardVariant = 'flat'): ViewStyle {
  const base: ViewStyle = {
    borderRadius: tokens.radius.lg,
    borderCurve: 'continuous',
  };

  if (variant === 'wash') {
    return {
      ...base,
      backgroundColor: theme.wash,
      borderWidth: 0,
    };
  }

  if (variant === 'selected') {
    return {
      ...base,
      backgroundColor: theme.surface,
      borderColor: theme.fill,
      borderWidth: 1.5,
    };
  }

  if (variant === 'alert') {
    return {
      ...base,
      backgroundColor: theme.surface,
      borderColor: theme.error,
      borderWidth: 1.5,
    };
  }

  const flat: ViewStyle = {
    ...base,
    backgroundColor: theme.surface,
    borderColor: theme.line,
    borderWidth: 1,
  };

  // Drop shadows create muddy halos on dark backgrounds; elevated cards stay bordered flat in dark mode.
  if (variant === 'elevated' && theme.scheme === 'light') {
    return {
      ...flat,
      shadowColor: SHADOW_INK,
      shadowOpacity: 0.06,
      shadowRadius: 12,
      shadowOffset: { width: 0, height: 3 },
      elevation: 2,
    };
  }

  return flat;
}
