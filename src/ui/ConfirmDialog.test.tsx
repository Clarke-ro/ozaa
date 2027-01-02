import { fireEvent, render, screen } from '@testing-library/react-native';
import '@/i18n/owner';
import { ConfirmDialog } from './ConfirmDialog';

jest.mock('lucide-react-native', () => new Proxy({}, { get: () => () => null }));
jest.mock('@/ui/PressableScale', () => {
  const { Pressable } = jest.requireActual('react-native');
  return { PressableScale: Pressable };
});

test('blocks backdrop press and hardware back while loading=true', async () => {
  const onCancel = jest.fn();
  const view = await render(
    <ConfirmDialog
      visible
      destructive
      loading
      title="Delete item?"
      message="This cannot be undone."
      onConfirm={jest.fn()}
      onCancel={onCancel}
    />,
  );

  expect(view.root).not.toBeNull();
  await fireEvent.press(screen.getByLabelText('Close', { includeHiddenElements: true }));
  await fireEvent(view.root!, 'requestClose');
  expect(onCancel).not.toHaveBeenCalled();
});

test('allows dismissing via backdrop or hardware back when loading=false', async () => {
  const onCancel = jest.fn();
  const view = await render(
    <ConfirmDialog
      visible
      title="Delete item?"
      message="This cannot be undone."
      onConfirm={jest.fn()}
      onCancel={onCancel}
    />,
  );

  expect(view.root).not.toBeNull();
  await fireEvent.press(screen.getByLabelText('Close', { includeHiddenElements: true }));
  await fireEvent(view.root!, 'requestClose');
  expect(onCancel).toHaveBeenCalledTimes(2);
});
