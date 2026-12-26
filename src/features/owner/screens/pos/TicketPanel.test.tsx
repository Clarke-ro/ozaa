import { fireEvent, render, screen } from '@testing-library/react-native';
import '@/i18n/owner';
import type { MenuItem } from '@/lib/api/types';
import { pesewas } from '@/lib/brand';
import type { DraftLine } from '../../desk/manualOrder';
import { computeSaleTotals } from '../../pos/saleTotals';
import { TicketPanel } from './TicketPanel';

jest.mock('lucide-react-native', () => new Proxy({}, { get: () => () => null }));
jest.mock('@/ui/VenueImage', () => ({ VenueImage: () => null }));
jest.mock('@/ui/PressableScale', () => {
  const { Pressable } = jest.requireActual('react-native');
  return { PressableScale: Pressable };
});
jest.mock('../../kit', () => {
  const { TextInput } = jest.requireActual('react-native');
  return {
    Field: ({
      label,
      value,
      onChangeText,
    }: {
      label: string;
      value: string;
      onChangeText: (t: string) => void;
    }) => <TextInput accessibilityLabel={label} value={value} onChangeText={onChangeText} />,
  };
});
jest.mock('../../kit/AnchoredMenu', () => {
  const { View } = jest.requireActual('react-native');
  return {
    useAnchoredMenu: () => ({
      anchor: { current: null },
      at: null,
      open: jest.fn(),
      close: jest.fn(),
    }),
    AnchoredMenu: ({ children }: { children: React.ReactNode }) => <View>{children}</View>,
  };
});

const jollof = {
  id: 'dish_jollof',
  name: { en: 'Jollof & chicken' },
  pricePesewas: 6500,
  photo: { url: 'https://example.com/jollof.jpg' },
  modifierGroups: [],
} as unknown as MenuItem;

const sobolo = {
  id: 'dish_sobolo',
  name: { en: 'Sobolo' },
  pricePesewas: 1500,
  photo: null,
  modifierGroups: [],
} as unknown as MenuItem;

const emptyPromo = {
  subtotalPesewas: 0,
  discountPesewas: 0,
  totalPesewas: 0,
  appliedName: null,
  invalidCode: false,
};

test('empty Current Sale disables Clear Cart and Pay and hides all order-type selectors', async () => {
  const view = await render(
    <TicketPanel
      lines={[]}
      totals={computeSaleTotals({ subtotalPesewas: pesewas(0) })}
      pricesIncludeTax={false}
      promoCode={null}
      promoPreview={emptyPromo}
      missing={null}
      note=""
      currency="GHS"
      onLines={jest.fn()}
      onNote={jest.fn()}
      onPromoCode={jest.fn()}
      onClear={jest.fn()}
      onPay={jest.fn()}
    />,
  );

  expect(screen.getByText('Current Sale')).toBeTruthy();
  expect(screen.getByRole('button', { name: 'Clear Cart' })).toBeDisabled();
  expect(screen.getByRole('button', { name: 'Pay' })).toBeDisabled();
  // Zero order-type, table, delivery, or payment selectors inside Current Sale.
  expect(screen.queryByRole('radio', { name: 'Takeaway' })).toBeNull();
  expect(screen.queryByRole('radio', { name: 'At a table' })).toBeNull();
  expect(screen.queryByRole('radio', { name: 'Delivery' })).toBeNull();
  expect(screen.queryByText('Cash')).toBeNull();
  view.unmount();
});

test('populated Current Sale supports stepper, trash delete, + Add Note, conditional E-VAT, Clear Cart, and Pay', async () => {
  const onLines = jest.fn();
  const onNote = jest.fn();
  const onClear = jest.fn();
  const onPay = jest.fn();
  const lines: DraftLine[] = [
    { key: jollof.id, item: jollof, quantity: 2, picks: {} },
    { key: sobolo.id, item: sobolo, quantity: 1, picks: {} },
  ];
  const totals = computeSaleTotals({
    subtotalPesewas: pesewas(14_500),
    tax: { enabled: true, pricesIncludeTax: false },
  });

  const view = await render(
    <TicketPanel
      lines={lines}
      totals={totals}
      pricesIncludeTax={false}
      promoCode={null}
      promoPreview={{ ...emptyPromo, subtotalPesewas: 14_500, totalPesewas: 14_500 }}
      missing={null}
      note=""
      currency="GHS"
      onLines={onLines}
      onNote={onNote}
      onPromoCode={jest.fn()}
      onClear={onClear}
      onPay={onPay}
    />,
  );

  expect(screen.getByText('Jollof & chicken')).toBeTruthy();
  expect(screen.getByText('GH₵130')).toBeTruthy();
  expect(screen.getByText('VAT')).toBeTruthy();
  expect(screen.getByText('NHIL')).toBeTruthy();
  expect(screen.getByText('GETFund')).toBeTruthy();

  await fireEvent.press(screen.getByRole('button', { name: 'One more Jollof & chicken' }));
  expect(onLines).toHaveBeenCalledWith([
    { ...lines[0], quantity: 3 },
    lines[1],
  ]);

  await fireEvent.press(screen.getByRole('button', { name: 'Remove Sobolo' }));
  expect(onLines).toHaveBeenLastCalledWith([lines[0]]);

  await fireEvent.press(screen.getByRole('button', { name: 'Add note' }));
  await fireEvent.changeText(screen.getByLabelText('Note for the kitchen'), 'Less pepper');
  expect(onNote).toHaveBeenCalledWith('Less pepper');

  await fireEvent.press(screen.getByRole('button', { name: 'Clear Cart' }));
  expect(onClear).toHaveBeenCalledTimes(1);

  await fireEvent.press(screen.getByRole('button', { name: 'Pay GH₵174.01' }));
  expect(onPay).toHaveBeenCalledTimes(1);
  view.unmount();
});

test('phone sheet (titled=false) exposes Add promo code and Clear Cart resets draft state', async () => {
  const onPromoCode = jest.fn();
  const onClear = jest.fn();
  const lines: DraftLine[] = [{ key: jollof.id, item: jollof, quantity: 1, picks: {} }];
  const totals = computeSaleTotals({ subtotalPesewas: pesewas(6_500) });

  const view = await render(
    <TicketPanel
      titled={false}
      lines={lines}
      totals={totals}
      pricesIncludeTax={false}
      promoCode={null}
      promoPreview={{ ...emptyPromo, subtotalPesewas: 6_500, totalPesewas: 6_500 }}
      missing={null}
      note=""
      currency="GHS"
      onLines={jest.fn()}
      onNote={jest.fn()}
      onPromoCode={onPromoCode}
      onClear={onClear}
      onPay={jest.fn()}
    />,
  );

  // Phone sheet hides the duplicate header title, yet keeps Add promo code directly reachable.
  expect(screen.queryByText('Current Sale')).toBeNull();
  await fireEvent.press(screen.getByRole('button', { name: 'Add promo code' }));
  await fireEvent.changeText(screen.getByLabelText('Promo code'), 'friday10');
  await fireEvent.press(screen.getByRole('button', { name: 'Apply' }));
  expect(onPromoCode).toHaveBeenCalledWith('FRIDAY10');

  // Reopen promo, type draft text, press Clear Cart, and confirm draft text is cleared.
  await fireEvent.press(screen.getByRole('button', { name: 'Add promo code' }));
  await fireEvent.changeText(screen.getByLabelText('Promo code'), 'STALE');
  await fireEvent.press(screen.getByRole('button', { name: 'Clear Cart' }));
  expect(onClear).toHaveBeenCalledTimes(1);
  await fireEvent.press(screen.getByRole('button', { name: 'Add promo code' }));
  expect(screen.getByLabelText('Promo code').props.value).toBe('');
  view.unmount();
});
