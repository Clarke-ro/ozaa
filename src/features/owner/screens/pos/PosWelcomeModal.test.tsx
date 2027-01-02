import { fireEvent, render, screen } from '@testing-library/react-native';
import '@/i18n/owner';
import { PosWelcomeModal } from './PosWelcomeModal';

jest.mock('lucide-react-native', () => new Proxy({}, { get: () => () => null }));
jest.mock('expo-image', () => ({ Image: () => null }));
jest.mock('@/ui/PressableScale', () => {
  const { Pressable } = jest.requireActual('react-native');
  return { PressableScale: Pressable };
});
jest.mock('./PosPinPad', () => {
  const { Text } = jest.requireActual('react-native');
  return {
    PosPinPad: () => <Text>PIN pad view</Text>,
  };
});

test('Android hardware back cannot bypass the POS lock screen', async () => {
  const onOpenRegister = jest.fn();
  const view = await render(
    <PosWelcomeModal
      visible
      venueId="ven_mamas"
      venue={undefined}
      featured={null}
      currency="GHS"
      cashierName="Ama"
      onOpenRegister={onOpenRegister}
    />,
  );

  // Triggering onRequestClose on the welcome lock screen must NOT unlock the register.
  expect(view.root).not.toBeNull();
  await fireEvent(view.root!, 'requestClose');
  expect(onOpenRegister).not.toHaveBeenCalled();

  // Switching to PIN pad and pressing hardware back returns to the welcome view, still locked.
  await fireEvent.press(screen.getByRole('button', { name: 'Switch cashier' }));
  expect(screen.getByText('PIN pad view')).toBeTruthy();
  await fireEvent(view.root!, 'requestClose');
  expect(onOpenRegister).not.toHaveBeenCalled();
  expect(screen.queryByText('PIN pad view')).toBeNull();
});
