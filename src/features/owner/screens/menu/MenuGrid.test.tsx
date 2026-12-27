import { StyleSheet } from 'react-native';
import { fireEvent, render, screen } from '@testing-library/react-native';
import '@/i18n/owner';
import type { MenuCategory, MenuItem } from '@/lib/api/types';
import { ThemeProvider, cravinsOwnerTheme } from '@/ui/theme';
import { MenuGrid } from './MenuGrid';

jest.mock('lucide-react-native', () => new Proxy({}, { get: () => () => null }));
jest.mock('lucide-react-native/icons/coffee', () => () => null);
jest.mock('lucide-react-native/icons/cup-soda', () => () => null);
jest.mock('lucide-react-native/icons/drumstick', () => () => null);
jest.mock('lucide-react-native/icons/egg-fried', () => () => null);
jest.mock('lucide-react-native/icons/fish', () => () => null);
jest.mock('lucide-react-native/icons/layout-grid', () => () => null);
jest.mock('lucide-react-native/icons/salad', () => () => null);
jest.mock('lucide-react-native/icons/soup', () => () => null);
jest.mock('@/ui/VenueImage', () => ({ VenueImage: () => null }));
jest.mock('@/ui/PressableScale', () => {
  const { Pressable } = jest.requireActual('react-native');
  return { PressableScale: Pressable };
});
jest.mock('../../kit', () => {
  const { Pressable } = jest.requireActual('react-native');
  return {
    CardGrid: jest.requireActual('../../kit/CardGrid').CardGrid,
    CategoryRail: jest.requireActual('../../kit/CategoryRail').CategoryRail,
    EmptyCard: jest.requireActual('../../kit/EmptyCard').EmptyCard,
    Toggle: ({
      value,
      onChange,
      label,
    }: {
      value: boolean;
      onChange: () => void;
      label: string;
    }) => (
      <Pressable
        accessibilityRole="switch"
        accessibilityLabel={label}
        accessibilityState={{ checked: value }}
        onPress={onChange}
      />
    ),
  };
});

const SECTIONS: MenuCategory[] = [
  { id: 'cat_mains', name: { en: 'Mains' }, kind: 'food', position: 1 },
  { id: 'cat_drinks', name: { en: 'Drinks' }, kind: 'drinks', position: 2 },
];

const DISHES: MenuItem[] = [
  {
    id: 'itm_jollof',
    categoryId: 'cat_mains',
    name: { en: 'Jollof & chicken' },
    pricePesewas: 6500,
    available: true,
    badges: ['popular'],
    photo: { url: 'https://example.com/jollof.jpg' },
    modifierGroups: [],
  } as unknown as MenuItem,
  {
    id: 'itm_sobolo',
    categoryId: 'cat_drinks',
    name: { en: 'Sobolo' },
    pricePesewas: 1500,
    available: true,
    badges: [],
    photo: { url: 'https://example.com/sobolo.jpg' },
    modifierGroups: [],
  } as unknown as MenuItem,
];

const baseProps = {
  sections: SECTIONS,
  dishes: DISHES,
  shown: DISHES,
  section: 'all',
  onSection: jest.fn(),
  filtering: false,
  onShowAll: jest.fn(),
  onNewSection: jest.fn(),
  currency: 'GHS',
  timeZone: 'Africa/Accra',
  onEditDish: jest.fn(),
  onToggleDish: jest.fn(),
};

test('renders unwrapped canvas container with CategoryRail counts and standalone DishCards after layout', async () => {
  const onSection = jest.fn();
  const onEditDish = jest.fn();
  const onToggleDish = jest.fn();

  const view = await render(
    <ThemeProvider theme={cravinsOwnerTheme}>
      <MenuGrid
        {...baseProps}
        onSection={onSection}
        onEditDish={onEditDish}
        onToggleDish={onToggleDish}
      />
    </ThemeProvider>,
  );

  // Root container sits directly on page canvas: no card surface fill or border, no POS panel.
  const root = screen.getByTestId('owner-menu-grid');
  const rootStyle = StyleSheet.flatten(root.props.style);
  expect(rootStyle.backgroundColor).toBeUndefined();
  expect(rootStyle.borderWidth).toBeUndefined();
  expect(screen.queryByTestId('pos-menu-panel')).toBeNull();

  // CategoryRail renders with icon+label+count chips and selects sections.
  const rail = screen.getByLabelText('Menu sections');
  expect(rail.props.accessibilityRole).toBe('radiogroup');
  await fireEvent.press(screen.getByRole('radio', { name: 'Drinks, 1 dish' }));
  expect(onSection).toHaveBeenCalledWith('cat_drinks');

  // Guarded until container width is measured, preventing a 6-column flash.
  expect(screen.queryByTestId('menu-dish-card-itm_jollof')).toBeNull();

  await fireEvent(root, 'layout', { nativeEvent: { layout: { width: 1000 } } });

  expect(screen.getByTestId('menu-dish-card-itm_jollof')).toBeTruthy();
  expect(screen.getByTestId('menu-dish-image-itm_jollof')).toBeTruthy();
  expect(screen.getByTestId('menu-dish-card-itm_sobolo')).toBeTruthy();
  expect(screen.getByTestId('menu-dish-image-itm_sobolo')).toBeTruthy();

  await fireEvent.press(screen.getByRole('button', { name: 'Edit Sobolo' }));
  expect(onEditDish).toHaveBeenCalledWith(DISHES[1]);

  await fireEvent.press(screen.getByRole('switch', { name: 'Sobolo on the menu' }));
  expect(onToggleDish).toHaveBeenCalledWith(DISHES[1]);
  await view.unmount();
});

test('shows empty states for no sections and no matching dishes', async () => {
  const onNewSection = jest.fn();
  const emptySectionsView = await render(
    <ThemeProvider theme={cravinsOwnerTheme}>
      <MenuGrid {...baseProps} sections={[]} dishes={[]} shown={[]} onNewSection={onNewSection} />
    </ThemeProvider>,
  );
  expect(screen.queryByTestId('owner-menu-grid')).toBeNull();
  await fireEvent.press(screen.getByRole('button', { name: 'New section' }));
  expect(onNewSection).toHaveBeenCalledTimes(1);
  await emptySectionsView.unmount();

  const onShowAll = jest.fn();
  const emptyShownView = await render(
    <ThemeProvider theme={cravinsOwnerTheme}>
      <MenuGrid {...baseProps} shown={[]} filtering onShowAll={onShowAll} />
    </ThemeProvider>,
  );
  expect(screen.getByText('0 dishes')).toBeTruthy();
  await fireEvent.press(screen.getByRole('button', { name: 'Show all dishes' }));
  expect(onShowAll).toHaveBeenCalledTimes(1);
  await emptyShownView.unmount();
});
