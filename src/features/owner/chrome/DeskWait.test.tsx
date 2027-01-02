import { fireEvent, render, screen } from '@testing-library/react-native';
import { Text } from 'react-native';
import '@/i18n/owner';
import { DeskWait } from './DeskWait';

let mockOnline = true;
jest.mock('lucide-react-native', () => new Proxy({}, { get: () => () => null }));
jest.mock('@/ui/OfflineNote', () => ({ useOnline: () => mockOnline }));
jest.mock('@/ui/PressableScale', () => {
  const { Pressable } = jest.requireActual('react-native');
  return { PressableScale: Pressable };
});

beforeEach(() => {
  mockOnline = true;
});

test('shows the error screen and Retry even when a dependent query stays loading=true', async () => {
  const onRetry = jest.fn();
  await render(
    <DeskWait loading error onRetry={onRetry}>
      <Text>Content</Text>
    </DeskWait>,
  );

  expect(screen.getByText(/did not load/i)).toBeTruthy();
  expect(screen.queryByLabelText('Loading')).toBeNull();
  await fireEvent.press(screen.getByRole('button', { name: 'Try again' }));
  expect(onRetry).toHaveBeenCalledTimes(1);
});

test('shows the loading skeleton while loading without error', async () => {
  await render(
    <DeskWait loading error={false} onRetry={jest.fn()}>
      <Text>Content</Text>
    </DeskWait>,
  );

  expect(screen.getByLabelText('Loading')).toBeTruthy();
  expect(screen.queryByText('Content')).toBeNull();
});

test('shows the offline alert when disconnected while loading or errored', async () => {
  mockOnline = false;
  await render(
    <DeskWait loading error={false} onRetry={jest.fn()}>
      <Text>Content</Text>
    </DeskWait>,
  );

  expect(screen.getByText(/offline/i)).toBeTruthy();
  expect(screen.queryByText('Content')).toBeNull();
});
