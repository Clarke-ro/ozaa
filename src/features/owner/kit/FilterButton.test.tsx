import { fireEvent, render, screen } from '@testing-library/react-native';
import '@/i18n/owner';
import { ThemeProvider, cravinsOwnerTheme } from '@/ui/theme';
import { FilterButton } from './FilterButton';

jest.mock('lucide-react-native/icons/sliders-horizontal', () => () => null);
jest.mock('@/ui/PressableScale', () => {
  const { Pressable } = jest.requireActual('react-native');
  return { PressableScale: Pressable };
});

test('renders Filter label with no count badge when count is 0 and calls onPress', async () => {
  const onPress = jest.fn();
  const view = await render(
    <ThemeProvider theme={cravinsOwnerTheme}>
      <FilterButton count={0} onPress={onPress} />
    </ThemeProvider>,
  );

  const button = screen.getByRole('button', { name: 'Filter' });
  expect(button).toBeTruthy();
  expect(screen.getByText('Filter')).toBeTruthy();
  expect(screen.queryByText('0')).toBeNull();

  await fireEvent.press(button);
  expect(onPress).toHaveBeenCalledTimes(1);
  await view.unmount();
});

test('shows active count badge and accessible label when filters are on', async () => {
  const onPress = jest.fn();
  const view = await render(
    <ThemeProvider theme={cravinsOwnerTheme}>
      <FilterButton count={1} onPress={onPress} />
    </ThemeProvider>,
  );

  const button = screen.getByRole('button', { name: 'Filter, 1 on' });
  expect(button).toBeTruthy();
  expect(screen.getByText('1')).toBeTruthy();

  await fireEvent.press(button);
  expect(onPress).toHaveBeenCalledTimes(1);
  await view.unmount();
});
