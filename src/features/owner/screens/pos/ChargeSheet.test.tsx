import { useState } from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import '@/i18n/owner';
import { pesewas } from '@/lib/brand';
import { EMPTY_DELIVERY, type DeliveryDraft, type OrderKind } from '../../pos/orderWhere';
import { computeSaleTotals } from '../../pos/saleTotals';
import { ChargeSheet } from './ChargeSheet';

jest.mock('lucide-react-native', () => new Proxy({}, { get: () => () => null }));
jest.mock('@/ui/PressableScale', () => {
  const { Pressable } = jest.requireActual('react-native');
  return { PressableScale: Pressable };
});

const mockCreateOrder = jest.fn();
const mockRecordManual = jest.fn();

jest.mock('@/lib/api', () => ({
  api: {
    ownerListTables: () =>
      Promise.resolve({
        items: [
          { id: 't1', code: '1', label: 'Table 1' },
          { id: 't3', code: '3', label: 'Table 3' },
        ],
      }),
    ownerGetFloor: () => Promise.resolve({ items: [] }),
    ownerCreateOrder: (...args: unknown[]) => mockCreateOrder(...args),
    ownerRecordManualPayment: (...args: unknown[]) => mockRecordManual(...args),
    ownerStartCounterMomo: jest.fn(),
    ownerGetPayment: jest.fn(),
  },
}));

jest.mock('../../kit', () => {
  const { Pressable, Text, TextInput, View } = jest.requireActual('react-native');
  return {
    toast: { success: jest.fn(), error: jest.fn() },
    ModalSheet: ({
      title,
      children,
      footer,
    }: {
      title: string;
      children: React.ReactNode;
      footer?: React.ReactNode;
    }) => (
      <View accessibilityRole="none">
        <Text>{title}</Text>
        {children}
        {footer}
      </View>
    ),
    Field: ({
      label,
      value,
      onChangeText,
    }: {
      label: string;
      value: string;
      onChangeText: (t: string) => void;
    }) => <TextInput accessibilityLabel={label} value={value} onChangeText={onChangeText} />,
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

function Harness({
  initialKind = null,
  initialSaved = null,
  onSendToKitchen = jest.fn(),
  onPaid = jest.fn(),
}: {
  initialKind?: OrderKind;
  initialSaved?: { id: string; number: number; totalPesewas: number } | null;
  onSendToKitchen?: jest.Mock;
  onPaid?: jest.Mock;
}) {
  const [kind, setKind] = useState<OrderKind>(initialKind);
  const [tableCode, setTableCode] = useState<string | null>(null);
  const [delivery, setDelivery] = useState<DeliveryDraft>(EMPTY_DELIVERY);
  const [savedOrder, setSavedOrder] = useState(initialSaved);
  const [momoAttempt, setMomoAttempt] = useState(0);
  const totals = computeSaleTotals({
    subtotalPesewas: pesewas(14_500),
    deliveryFeePesewas: pesewas(kind === 'delivery' ? 1_500 : 0),
  });

  return (
    <ChargeSheet
      venueId="ven_mamas"
      clientOrderId="order-uuid-1"
      lines={[{ menuItemId: 'dish_jollof', quantity: 2, modifierOptionIds: [] }]}
      note=""
      count={2}
      totals={totals}
      pricesIncludeTax={false}
      orderKind={kind}
      tableCode={tableCode}
      delivery={delivery}
      methods={['cash', 'card_machine']}
      currency="GHS"
      sending={false}
      savedOrder={savedOrder as never}
      momoAttempt={momoAttempt}
      onOrderCreated={(order) => setSavedOrder(order)}
      onMomoAttempt={setMomoAttempt}
      onOrderKind={setKind}
      onTable={setTableCode}
      onDelivery={setDelivery}
      onSendToKitchen={onSendToKitchen}
      onPaid={onPaid}
      onClose={jest.fn()}
    />
  );
}

beforeEach(() => {
  mockCreateOrder.mockReset();
  mockRecordManual.mockReset();
});

test('Step 1 blocks advancing without order destination, supports Online pickup validation, and advances to Step 2 cash payment', async () => {
  const order = { id: 'ord_1', number: 42, totalPesewas: 14_500 };
  mockCreateOrder.mockResolvedValue(order);
  mockRecordManual.mockResolvedValue({ ...order, paymentStatus: 'paid' });
  const onPaid = jest.fn();

  const client = new QueryClient({
    defaultOptions: { queries: { gcTime: Infinity }, mutations: { gcTime: Infinity } },
  });
  const view = await render(
    <QueryClientProvider client={client}>
      <Harness onPaid={onPaid} />
    </QueryClientProvider>,
  );

  expect(screen.getByText('Order details')).toBeTruthy();

  await fireEvent.press(screen.getByRole('button', { name: 'Continue to payment' }));
  expect(
    screen.getByText('Pick At a table, Takeaway, Online pickup, or Delivery first.'),
  ).toBeTruthy();

  // Online pickup validates name and Ghana phone.
  await fireEvent.press(screen.getByRole('radio', { name: 'Online pickup' }));
  await fireEvent.press(screen.getByRole('button', { name: 'Continue to payment' }));
  expect(screen.getByText('Add customer name and Ghana phone.')).toBeTruthy();

  await fireEvent.changeText(screen.getByLabelText('Customer name'), 'Ama');
  await fireEvent.changeText(screen.getByLabelText('Customer phone'), '024 555 0192');
  await fireEvent.press(screen.getByRole('button', { name: 'Continue to payment' }));

  // Step 2: summary pill with Change + payment method tiles + Mark paid.
  expect(screen.getByText('Online pickup · Ama')).toBeTruthy();
  expect(screen.getByRole('button', { name: 'Change' })).toBeTruthy();

  await act(async () => {
    await fireEvent.press(screen.getByRole('button', { name: 'Mark paid' }));
  });

  expect(mockCreateOrder).toHaveBeenCalledWith(
    'ven_mamas',
    expect.objectContaining({
      tableCode: null,
      fulfilment: { type: 'pickup', contact: { name: 'Ama', phone: '+233245550192' } },
    }),
    { idempotencyKey: 'order-uuid-1' },
  );
  expect(mockRecordManual).toHaveBeenCalledWith(
    'ord_1',
    { method: 'cash' },
    { idempotencyKey: 'order-uuid-1-paid' },
  );
  expect(onPaid).toHaveBeenCalledTimes(1);

  view.unmount();
  client.clear();
});

test('Step 1 supports Table selection with Send to kitchen (unpaid)', async () => {
  const onSend = jest.fn();
  const client = new QueryClient({
    defaultOptions: { queries: { gcTime: Infinity }, mutations: { gcTime: Infinity } },
  });
  const view = await render(
    <QueryClientProvider client={client}>
      <Harness onSendToKitchen={onSend} />
    </QueryClientProvider>,
  );

  const tableOption = await screen.findByRole('radio', { name: 'At a table' });
  await fireEvent.press(tableOption);
  await fireEvent.press(screen.getByRole('radio', { name: 'Table 3' }));
  await fireEvent.press(screen.getByRole('button', { name: 'Send to kitchen' }));

  expect(onSend).toHaveBeenCalledWith({ tableCode: '3', fulfilment: undefined });
  view.unmount();
  client.clear();
});

test('Step 2 Change returns to Step 1 for Delivery fee, and exact cash uses server order.totalPesewas', async () => {
  // Server waives delivery fee (14_500) even though client estimated 16_000: server total wins.
  const serverOrder = { id: 'ord_2', number: 43, totalPesewas: 14_500 };
  mockCreateOrder.mockResolvedValue(serverOrder);
  mockRecordManual.mockResolvedValue({ ...serverOrder, paymentStatus: 'paid' });
  const onPaid = jest.fn();

  const client = new QueryClient({
    defaultOptions: { queries: { gcTime: Infinity }, mutations: { gcTime: Infinity } },
  });
  const view = await render(
    <QueryClientProvider client={client}>
      <Harness initialKind="takeaway" onPaid={onPaid} />
    </QueryClientProvider>,
  );

  await fireEvent.press(screen.getByRole('button', { name: 'Continue to payment' }));
  await fireEvent.press(screen.getByRole('button', { name: 'Change' }));
  await fireEvent.press(screen.getByRole('radio', { name: 'Delivery' }));
  expect(screen.getByText('Delivery fee')).toBeTruthy();
  expect(screen.getByText('GH₵160')).toBeTruthy();

  await fireEvent.changeText(screen.getByLabelText('Customer name'), 'Kwame');
  await fireEvent.changeText(screen.getByLabelText('Customer phone'), '024 555 0192');
  await fireEvent.changeText(screen.getByLabelText('Delivery address'), 'Oxford St, Osu');
  await fireEvent.press(screen.getByRole('button', { name: 'Continue to payment' }));

  await act(async () => {
    await fireEvent.press(screen.getByRole('button', { name: 'Mark paid' }));
  });

  expect(onPaid).toHaveBeenCalledWith(
    expect.objectContaining({ tenderedPesewas: 14_500, method: 'cash' }),
  );
  view.unmount();
  client.clear();
});

test('reopening ChargeSheet with a lifted savedOrder jumps straight to Step 2 with Change hidden and retries payment only', async () => {
  const existingOrder = { id: 'ord_saved', number: 77, totalPesewas: 14_500 };
  mockRecordManual.mockResolvedValue({ ...existingOrder, paymentStatus: 'paid' });
  const onPaid = jest.fn();

  const client = new QueryClient({
    defaultOptions: { queries: { gcTime: Infinity }, mutations: { gcTime: Infinity } },
  });
  const view = await render(
    <QueryClientProvider client={client}>
      <Harness initialKind="takeaway" initialSaved={existingOrder} onPaid={onPaid} />
    </QueryClientProvider>,
  );

  expect(screen.getByText('Charge GH₵145')).toBeTruthy();
  expect(screen.queryByRole('button', { name: 'Change' })).toBeNull();

  await act(async () => {
    await fireEvent.press(screen.getByRole('button', { name: 'Mark paid' }));
  });

  expect(mockCreateOrder).not.toHaveBeenCalled();
  expect(mockRecordManual).toHaveBeenCalledWith(
    'ord_saved',
    { method: 'cash' },
    { idempotencyKey: 'order-uuid-1-paid' },
  );
  expect(onPaid).toHaveBeenCalledTimes(1);
  view.unmount();
  client.clear();
});
