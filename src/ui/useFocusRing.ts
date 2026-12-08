import { useState } from 'react';
import { StyleSheet, type TextInputProps, type ViewStyle } from 'react-native';
import { tokens } from '@/theme/tokens';
import { useTheme } from './theme';

type FocusHandlers = Pick<TextInputProps, 'onFocus' | 'onBlur'>;

/**
 * The ring a text field shows while it has the cursor, in the theme fill: the brand orange, or the
 * venue colour on guest pages (brand.md: orange on focus rings). It is an outline drawn over the
 * field's own edge (`tokens.focus`), so it follows the rounded corners and nothing moves.
 */
export function focusRing(color: string): ViewStyle {
  return {
    outlineColor: color,
    outlineStyle: 'solid',
    outlineWidth: tokens.focus.ring,
    outlineOffset: tokens.focus.offset,
  };
}

/**
 * For a text field: whether it has the cursor, the ring to put on its box, and the handlers to
 * spread on its TextInput. Pass the field's own onFocus/onBlur here so they still run.
 */
export function useFocusRing({ onFocus, onBlur }: FocusHandlers = {}) {
  const theme = useTheme();
  const [focused, setFocused] = useState(false);
  const focusProps: FocusHandlers = {
    onFocus: (event) => {
      setFocused(true);
      onFocus?.(event);
    },
    onBlur: (event) => {
      setFocused(false);
      onBlur?.(event);
    },
  };
  return { focused, ring: focused ? focusRing(theme.fill) : undefined, focusProps };
}

/**
 * Put on every TextInput. On the web the browser draws its own square line around the text box
 * when it has the cursor, which ignores the field's rounded corners; the ring replaces it. The
 * style must be solid too: Chrome draws its default `auto` line even at zero width.
 */
export const bareInput = StyleSheet.create({
  input: { outlineStyle: 'solid', outlineWidth: 0 },
}).input;
