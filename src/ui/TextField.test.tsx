import { StyleSheet } from 'react-native';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { tokens } from '@/theme/tokens';
import { TextField } from './TextField';
import { cravinsTheme } from './theme';

const fieldStyle = () =>
  StyleSheet.flatten(screen.getByLabelText('Name').props.style) as Record<string, unknown>;

test('the browser line is always off, and the field rings itself while it has the cursor', async () => {
  await render(<TextField accessibilityLabel="Name" style={{ borderWidth: 1 }} />);
  expect(fieldStyle()).toMatchObject({ borderWidth: 1, outlineStyle: 'solid', outlineWidth: 0 });
  await fireEvent(screen.getByLabelText('Name'), 'focus');
  expect(fieldStyle()).toMatchObject({
    outlineColor: cravinsTheme.fill,
    outlineWidth: tokens.focus.ring,
  });
});

test('a field in a box leaves the ring to the box', async () => {
  await render(<TextField accessibilityLabel="Name" inBox />);
  await fireEvent(screen.getByLabelText('Name'), 'focus');
  expect(fieldStyle().outlineWidth).toBe(0);
});
