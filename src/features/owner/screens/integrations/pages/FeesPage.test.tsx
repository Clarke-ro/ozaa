import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import '@/i18n/owner';
import { FeesPage } from './FeesPage';

jest.mock('lucide-react-native', () => new Proxy({}, { get: () => () => null }));

const mockGetPaymentSettings = jest.fn();
const mockGetVenue = jest.fn();
const mockSetFees = jest.fn();

jest.mock('@/lib/api', () => ({
  api: {
    ownerGetPaymentSettings: (...args: unknown[]) => mockGetPaymentSettings(...args),
    ownerGetVenue: (...args: unknown[]) => mockGetVenue(...args),
    ownerSetFeePassing: (...args: unknown[]) => mockSetFees(...args),
  },
}));

jest.mock('../../../chrome/OwnerPage', () => ({
  DeskWait: ({ children }: { children: React.ReactNode }) => children,
}));

jest.mock('../../../kit', () => {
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
    SwitchRow: ({
      label,
      value,
      onChange,
    }: {
      label: string;
      value: boolean;
      onChange: (next: boolean) => void;
    }) => (
      <Pressable
        accessibilityRole="switch"
        accessibilityLabel={label}
        accessibilityState={{ checked: value }}
        onPress={() => onChange(!value)}
      />
    ),
    Chips: ({
      options,
      onChange,
    }: {
      options: { id: string; label: string }[];
      onChange: (ids: string[]) => void;
    }) =>
      options.map((option) => (
        <Pressable
          key={option.id}
          accessibilityRole="radio"
          accessibilityLabel={option.label}
          onPress={() => onChange([option.id])}
        >
          <Text>{option.label}</Text>
        </Pressable>
      )),
  };
});

beforeEach(() => {
  mockGetPaymentSettings.mockReset();
  mockGetVenue.mockReset();
  mockSetFees.mockReset();
});

test('formats the example bill in the venue currency and toggles fee passing inline', async () => {
  mockGetPaymentSettings.mockResolvedValue({
    paystack: { mode: 'test', publicKey: 'pk_test_1234567890', secretKeyHint: '••••0000' },
    feePassing: { enabled: true, percent: 100 },
    manual: {
      cash: true,
      cardMachine: false,
      bankTransfer: { enabled: false },
      momo: { enabled: false },
    },
  });
  mockGetVenue.mockResolvedValue({ id: 'ven_ng', currency: 'NGN' });
  mockSetFees.mockImplementation((_venueId: string, body: unknown) =>
    Promise.resolve({ feePassing: body }),
  );
  const done = jest.fn();

  const client = new QueryClient({
    defaultOptions: { queries: { gcTime: Infinity }, mutations: { gcTime: Infinity } },
  });
  const view = await render(
    <QueryClientProvider client={client}>
      <FeesPage venueId="ven_ng" done={done} />
    </QueryClientProvider>,
  );

  // Venue currency (₦ / NGN) appears in the example instead of hardcoded GH₵.
  expect(await screen.findByText(/On a ₦100 bill/)).toBeTruthy();

  // Inline switch lets the owner turn fee passing off directly from FeesPage.
  const toggle = screen.getByRole('switch', { name: 'Pass fees to customers' });
  expect(toggle.props.accessibilityState.checked).toBe(true);
  await act(async () => {
    fireEvent.press(toggle);
  });
  expect(mockSetFees).toHaveBeenCalledWith('ven_ng', { enabled: false, percent: 100 });
  expect(done).not.toHaveBeenCalled();

  // Picking a share turns fee passing on and calls done() to return to Integrations.
  await act(async () => {
    fireEvent.press(screen.getByRole('radio', { name: '50%' }));
  });
  expect(mockSetFees).toHaveBeenCalledWith('ven_ng', { enabled: true, percent: 50 });
  expect(done).toHaveBeenCalledTimes(1);

  view.unmount();
  client.clear();
});
