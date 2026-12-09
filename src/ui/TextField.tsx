// The one place the app uses React Native's TextInput (eslint.config.js), so every field gets the
// same focus ring.
// eslint-disable-next-line no-restricted-imports
import { TextInput, type TextInputProps } from 'react-native';
import { bareInput, useFocusRing } from './useFocusRing';

export type TextFieldProps = TextInputProps & {
  /**
   * The field sits inside its own rounded box (a search pill, a phone field with +233), so the box
   * draws the ring: the parent calls useFocusRing, puts `ring` on the box and passes `focusProps`
   * here. Left out, the field is its own box and draws the ring on itself.
   */
  inBox?: boolean;
};

/**
 * Every text field in the app. It turns off the browser's own square focus line and, unless it
 * sits in a box, shows the theme's focus ring while it has the cursor (useFocusRing).
 */
export function TextField({ inBox = false, style, onFocus, onBlur, ...rest }: TextFieldProps) {
  const { ring, focusProps } = useFocusRing({ onFocus, onBlur });
  return <TextInput {...rest} {...focusProps} style={[style, bareInput, !inBox && ring]} />;
}
