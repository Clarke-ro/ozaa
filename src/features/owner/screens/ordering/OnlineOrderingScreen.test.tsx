import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import '@/i18n/owner';
import { OnlineOrderingScreen } from './OnlineOrderingScreen';

jest.mock('lucide-react-native', () => new Proxy({}, { get: () => () => null }));
jest.mock('@/ui/PressableScale', () => {
  const { Pressable } = jest.requireActual('react-native');
  return { PressableScale: Pressable };
});

const mockGetVenue = jest.fn();
const mockUpdateVenue = jest.fn();
const mockHereOnce = jest.fn();

jest.mock('@/lib/api', () => ({
  api: {
    ownerGetVenue: (...args: unknown[]) => mockGetVenue(...args),
    ownerUpdateVenue: (...args: unknown[]) => mockUpdateVenue(...args),
  },
}));

jest.mock('@/lib/here', () => ({
  hereOnce: () => mockHereOnce(),
}));

jest.mock('@/features/session', () => ({
  useOwnerSession: (selector: (s: { venueId: string }) => unknown) =>
    selector({ venueId: 'ven_mamas' }),
}));

jest.mock('../../chrome/OwnerPage', () => {
  const { View } = jest.requireActual('react-native');
  return {
    DeskWait: ({ children }: { children: React.ReactNode }) => children,
    OwnerPage: ({ children, footer }: { children: React.ReactNode; footer?: React.ReactNode }) => (
      <View>
        {children}
        {footer}
      </View>
    ),
  };
});

jest.mock('./TableOrdersSection', () => ({
  TableOrdersSection: () => null,
}));

jest.mock('../../kit', () => {
  const { Pressable, Text, View } = jest.requireActual('react-native');
  return {
    toast: { success: jest.fn(), error: jest.fn() },
    Section: ({ title, children }: { title: string; children: React.ReactNode }) => (
      <View>
        <Text>{title}</Text>
        {children}
      </View>
    ),
    SectionBody: ({ children }: { children: React.ReactNode }) => <View>{children}</View>,
    SwitchRow: ({ label }: { label: string }) => <Text>{label}</Text>,
    Stepper: ({ label }: { label: string }) => <Text>{label}</Text>,
    SaveBar: ({ visible }: { visible: boolean }) =>
      visible ? <Text>Unsaved changes bar</Text> : null,
  };
});

jest.mock('./SettingRow', () => {
  const { TextInput, View } = jest.requireActual('react-native');
  return {
    SettingRow: ({ children }: { children: React.ReactNode }) => <View>{children}</View>,
    MoneyInput: ({
      label,
      value,
      onChange,
    }: {
      label: string;
      value: string;
      onChange: (text: string) => void;
    }) => <TextInput accessibilityLabel={label} value={value} onChangeText={onChange} />,
  };
});

test('updating the GPS pin keeps unsaved delivery fee edits intact', async () => {
  mockGetVenue.mockResolvedValue({
    id: 'ven_mamas',
    name: "Mama's Kitchen",
    currency: 'GHS',
    location: { label: 'Osu', lat: null, lng: null },
    tableOrdersToKitchen: false,
    onlineOrdering: {
      enabled: true,
      pickup: { enabled: true, prepMinutes: 20 },
      delivery: {
        enabled: true,
        minimumFeePesewas: 1500,
        feePerKmPesewas: 300,
        maxDistanceKm: 8,
        freeOverPesewas: null,
      },
      minimumOrderPesewas: 3000,
    },
  });
  mockHereOnce.mockResolvedValue({ ok: true, point: { lat: 5.556, lng: -0.1822 } });
  mockUpdateVenue.mockResolvedValue({});

  const client = new QueryClient({
    defaultOptions: { queries: { gcTime: Infinity }, mutations: { gcTime: Infinity } },
  });
  const view = await render(
    <QueryClientProvider client={client}>
      <OnlineOrderingScreen />
    </QueryClientProvider>,
  );

  // Edit the delivery fee so the form has unsaved edits.
  const feeInput = await screen.findByLabelText('Delivery fee');
  await fireEvent.changeText(feeInput, '25');
  expect(screen.getByText('Unsaved changes bar')).toBeTruthy();

  // Tap "Use my current location" to save the GPS pin.
  await act(async () => {
    await fireEvent.press(screen.getByRole('button', { name: 'Use my current location' }));
  });

  expect(mockUpdateVenue).toHaveBeenCalledWith('ven_mamas', {
    location: { label: 'Osu', lat: 5.556, lng: -0.1822 },
  });
  // The unsaved delivery fee edit MUST survive setting the pin.
  expect(screen.getByLabelText('Delivery fee').props.value).toBe('25');
  expect(screen.getByText('Unsaved changes bar')).toBeTruthy();

  view.unmount();
  client.clear();
});
