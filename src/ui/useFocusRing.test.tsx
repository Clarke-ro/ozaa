import { StyleSheet, Text, View } from 'react-native';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { tokens } from '@/theme/tokens';
import { TextField } from './TextField';
import { cravinsTheme, ThemeProvider } from './theme';
import { useFocusRing } from './useFocusRing';

const venueTheme = { ...cravinsTheme, fill: '#0B6E4F' };

function Field({ onFocus }: { onFocus?: () => void }) {
  const { ring, focusProps } = useFocusRing({ onFocus });
  return (
    <View testID="box" style={ring}>
      <TextField accessibilityLabel="Name" inBox {...focusProps} />
      <Text>field</Text>
    </View>
  );
}

const boxStyle = () => StyleSheet.flatten(screen.getByTestId('box').props.style) ?? {};

test('no ring until the field has the cursor', async () => {
  await render(<Field />);
  expect(boxStyle().outlineWidth).toBeUndefined();
});

test('the ring uses the theme fill and the focus tokens, and goes on blur', async () => {
  await render(
    <ThemeProvider theme={venueTheme}>
      <Field />
    </ThemeProvider>,
  );
  await fireEvent(screen.getByLabelText('Name'), 'focus');
  expect(boxStyle()).toMatchObject({
    outlineColor: '#0B6E4F',
    outlineStyle: 'solid',
    outlineWidth: tokens.focus.ring,
    outlineOffset: tokens.focus.offset,
  });
  await fireEvent(screen.getByLabelText('Name'), 'blur');
  expect(boxStyle().outlineWidth).toBeUndefined();
});

test("the field's own focus handler still runs", async () => {
  const onFocus = jest.fn();
  await render(<Field onFocus={onFocus} />);
  await fireEvent(screen.getByLabelText('Name'), 'focus');
  expect(onFocus).toHaveBeenCalledTimes(1);
});
