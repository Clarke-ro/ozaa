import { fireEvent, render, screen } from '@testing-library/react-native';
import { FilterChipBar } from './FilterChipBar';

jest.mock('@/ui/PressableScale', () => {
  const { Pressable } = jest.requireActual('react-native');
  return { PressableScale: Pressable };
});

test('FilterChipBar renders tab chips by default and selects on press', async () => {
  const onChange = jest.fn();
  const view = await render(
    <FilterChipBar
      label="Filter customers"
      value="all"
      onChange={onChange}
      options={[
        { id: 'all', label: 'All' },
        { id: 'regular', label: 'Regulars' },
      ]}
    />,
  );

  expect(screen.getByRole('tab', { name: 'All', selected: true })).toBeTruthy();
  await fireEvent.press(screen.getByRole('tab', { name: 'Regulars' }));
  expect(onChange).toHaveBeenCalledWith('regular');
  view.unmount();
});

test('FilterChipBar supports radio role for channel filters', async () => {
  const onChange = jest.fn();
  const view = await render(
    <FilterChipBar
      role="radio"
      label="Filter by channel"
      value="all"
      onChange={onChange}
      options={[
        { id: 'all', label: 'All' },
        { id: 'table', label: 'Table QR' },
      ]}
    />,
  );

  expect(screen.getByRole('radio', { name: 'All', checked: true })).toBeTruthy();
  await fireEvent.press(screen.getByRole('radio', { name: 'Table QR' }));
  expect(onChange).toHaveBeenCalledWith('table');
  view.unmount();
});

test('FilterChipBar renders optional counts and exposes them in accessibilityLabel', async () => {
  const onChange = jest.fn();
  const view = await render(
    <FilterChipBar
      label="Filter promos"
      value="all"
      onChange={onChange}
      options={[
        { id: 'all', label: 'All', count: 3 },
        { id: 'running', label: 'Running', count: 2 },
      ]}
    />,
  );

  expect(screen.getByRole('tab', { name: 'All, 3', selected: true })).toBeTruthy();
  await fireEvent.press(screen.getByRole('tab', { name: 'Running, 2' }));
  expect(onChange).toHaveBeenCalledWith('running');
  view.unmount();
});
