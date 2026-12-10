import type { ReactNode } from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';
import { tokens } from '@/theme/tokens';
import { PressableScale } from './PressableScale';
import { cardSurface, type CardVariant } from './cardSurface';
import { useTheme } from './theme';

export type CardPadding = 'none' | 'sm' | 'md' | 'lg';

const PAD: Record<CardPadding, number> = {
  none: 0,
  sm: tokens.space[3],
  md: tokens.space[4],
  lg: tokens.owner.controls.cardPadding,
};

/**
 * Unified Card container shared across guest and owner apps.
 * Matches the flat, bordered 16 px Analytics Panel benchmark and inherits Light/Dark and Venue
 * themes automatically via `cardSurface`.
 */
export function Card({
  children,
  variant = 'flat',
  pad = 'md',
  onPress,
  accessibilityLabel,
  accessibilityHint,
  style,
}: {
  children: ReactNode;
  variant?: CardVariant;
  pad?: CardPadding;
  onPress?: () => void;
  accessibilityLabel?: string;
  accessibilityHint?: string;
  style?: StyleProp<ViewStyle>;
}) {
  const theme = useTheme();
  const surface = cardSurface(theme, variant);
  const padding = PAD[pad];

  if (!onPress) {
    return <View style={[surface, padding ? { padding } : null, style]}>{children}</View>;
  }

  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityHint={accessibilityHint}
      onPress={onPress}
      style={({ pressed }) => [
        surface,
        padding ? { padding } : null,
        pressed && { backgroundColor: theme.wash },
        style,
      ]}
    >
      {children}
    </PressableScale>
  );
}
