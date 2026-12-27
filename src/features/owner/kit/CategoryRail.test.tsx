import { StyleSheet } from 'react-native';
import { fireEvent, render, screen } from '@testing-library/react-native';
import '@/i18n/owner';
import { ThemeProvider, cravinsOwnerDarkTheme, cravinsOwnerTheme } from '@/ui/theme';
import { CategoryRail, type RailCategory } from './CategoryRail';

jest.mock('lucide-react-native', () => new Proxy({}, { get: () => () => null }));
jest.mock('lucide-react-native/icons/coffee', () => () => null);
jest.mock('lucide-react-native/icons/cup-soda', () => () => null);
jest.mock('lucide-react-native/icons/drumstick', () => () => null);
jest.mock('lucide-react-native/icons/egg-fried', () => () => null);
jest.mock('lucide-react-native/icons/fish', () => () => null);
jest.mock('lucide-react-native/icons/layout-grid', () => () => null);
jest.mock('lucide-react-native/icons/salad', () => () => null);
jest.mock('lucide-react-native/icons/soup', () => () => null);
jest.mock('@/ui/PressableScale', () => {
  const { Pressable } = jest.requireActual('react-native');
  return { PressableScale: Pressable };
});

const ITEMS: readonly RailCategory[] = [
  { id: 'all', label: 'All', count: 5, icon: 'all' },
  { id: 'cat_mains', label: 'Mains', count: 4, icon: 'food' },
  { id: 'cat_drinks', label: 'Drinks', count: 1, icon: 'drink' },
];

test('renders radiogroup with labels, dish count badges, aria-checked state, and calls onChange', async () => {
  const onChange = jest.fn();
  const view = await render(
    <ThemeProvider theme={cravinsOwnerTheme}>
      <CategoryRail items={ITEMS} value="all" onChange={onChange} />
    </ThemeProvider>,
  );

  const rail = screen.getByLabelText('Menu sections');
  expect(rail.props.accessibilityRole).toBe('radiogroup');

  const allChip = screen.getByRole('radio', { name: 'All, 5 dishes', checked: true });
  const mainsChip = screen.getByRole('radio', { name: 'Mains, 4 dishes', checked: false });
  const drinksChip = screen.getByRole('radio', { name: 'Drinks, 1 dish', checked: false });

  expect(allChip).toBeTruthy();
  expect(mainsChip).toBeTruthy();
  expect(drinksChip).toBeTruthy();

  expect(screen.getByText('All')).toBeTruthy();
  expect(screen.getByText('5')).toBeTruthy();
  expect(screen.getByText('Drinks')).toBeTruthy();
  expect(screen.getByText('1')).toBeTruthy();

  await fireEvent.press(drinksChip);
  expect(onChange).toHaveBeenCalledWith('cat_drinks');
  await view.unmount();
});

test('adapts active count pill fill for light and dark schemes', async () => {
  const lightView = await render(
    <ThemeProvider theme={cravinsOwnerTheme}>
      <CategoryRail items={ITEMS} value="all" onChange={jest.fn()} />
    </ThemeProvider>,
  );
  const lightCountStyle = StyleSheet.flatten(screen.getByText('5').parent?.props.style);
  expect(lightCountStyle.backgroundColor).toBe('rgba(255,255,255,0.18)');
  await lightView.unmount();

  const darkView = await render(
    <ThemeProvider theme={cravinsOwnerDarkTheme}>
      <CategoryRail items={ITEMS} value="all" onChange={jest.fn()} />
    </ThemeProvider>,
  );
  const darkCountStyle = StyleSheet.flatten(screen.getByText('5').parent?.props.style);
  expect(darkCountStyle.backgroundColor).toBe('rgba(0,0,0,0.14)');
  await darkView.unmount();
});
