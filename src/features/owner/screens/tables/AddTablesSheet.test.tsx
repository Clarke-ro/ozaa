import type { ReactNode } from 'react';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { AddTablesSheet } from './AddTablesSheet';

jest.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));

jest.mock('lucide-react-native', () => ({
  Hash: () => null,
  Tag: () => null,
}));

jest.mock('@/ui/PressableScale', () => {
  const { Pressable } = jest.requireActual('react-native');
  return { PressableScale: Pressable };
});

jest.mock('../../kit', () => {
  const { Pressable, Text, TextInput, View } = jest.requireActual('react-native');
  return {
    ModalSheet: ({ visible, children }: { visible: boolean; children: ReactNode }) =>
      visible ? <View>{children}</View> : null,
    Field: ({
      label,
      value,
      onChangeText,
    }: {
      label: string;
      value: string;
      onChangeText: (v: string) => void;
    }) => <TextInput accessibilityLabel={label} value={value} onChangeText={onChangeText} />,
    Segmented: ({
      options,
      onChange,
    }: {
      options: { id: string; label: string }[];
      onChange: (id: string) => void;
    }) => (
      <View>
        {options.map((o) => (
          <Pressable key={o.id} onPress={() => onChange(o.id)}>
            <Text>{o.label}</Text>
          </Pressable>
        ))}
      </View>
    ),
  };
});

test('AddTablesSheet resets inputs when closed and reopened', async () => {
  const view = await render(
    <AddTablesSheet visible onClose={jest.fn()} onAdd={jest.fn()} loading={false} existing={[]} />,
  );

  const prefixInput = screen.getByLabelText('ownerTables.prefix');
  await fireEvent.changeText(prefixInput, 'Patio');
  expect(prefixInput.props.value).toBe('Patio');

  await view.rerender(
    <AddTablesSheet
      visible={false}
      onClose={jest.fn()}
      onAdd={jest.fn()}
      loading={false}
      existing={[]}
    />,
  );
  await view.rerender(
    <AddTablesSheet visible onClose={jest.fn()} onAdd={jest.fn()} loading={false} existing={[]} />,
  );

  expect(screen.getByLabelText('ownerTables.prefix').props.value).toBe('');
  view.unmount();
});
