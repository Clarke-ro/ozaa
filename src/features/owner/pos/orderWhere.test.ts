import {
  EMPTY_DELIVERY,
  orderWhereSummary,
  validateOrderWhere,
  type DeliveryDraft,
} from './orderWhere';

describe('validateOrderWhere', () => {
  test('requires staff to explicitly choose Takeaway, Table, Online pickup, or Delivery', () => {
    expect(validateOrderWhere(null, null, EMPTY_DELIVERY)).toEqual({
      ok: false,
      reason: 'kind',
    });
  });

  test('accepts Takeaway with null tableCode and no fulfilment', () => {
    expect(validateOrderWhere('takeaway', null, EMPTY_DELIVERY)).toEqual({
      ok: true,
      tableCode: null,
      fulfilment: undefined,
    });
  });

  test('requires a non-blank selected tableCode when Table is chosen and trims it', () => {
    expect(validateOrderWhere('table', null, EMPTY_DELIVERY)).toEqual({
      ok: false,
      reason: 'table',
    });
    expect(validateOrderWhere('table', '   ', EMPTY_DELIVERY)).toEqual({
      ok: false,
      reason: 'table',
    });
    expect(validateOrderWhere('table', ' 3 ', EMPTY_DELIVERY)).toEqual({
      ok: true,
      tableCode: '3',
      fulfilment: undefined,
    });
  });

  test('validates customer name and Ghana phone when Online pickup is chosen', () => {
    const noName: DeliveryDraft = { name: '  ', phone: '024 555 0192', address: '' };
    expect(validateOrderWhere('pickup', null, noName)).toEqual({
      ok: false,
      reason: 'pickup',
    });

    const badPhone: DeliveryDraft = { name: 'Ama', phone: '123', address: '' };
    expect(validateOrderWhere('pickup', null, badPhone)).toEqual({
      ok: false,
      reason: 'pickup',
    });

    const valid: DeliveryDraft = { name: ' Ama Boateng ', phone: '024 555 0192', address: '' };
    expect(validateOrderWhere('pickup', null, valid)).toEqual({
      ok: true,
      tableCode: null,
      fulfilment: {
        type: 'pickup',
        contact: { name: 'Ama Boateng', phone: '+233245550192' },
      },
    });
  });

  test('validates Ghana phone, name, and address when Delivery is chosen', () => {
    const partial: DeliveryDraft = { name: 'Kwame', phone: '024 555 0192', address: '' };
    expect(validateOrderWhere('delivery', null, partial)).toEqual({
      ok: false,
      reason: 'delivery',
    });

    const badPhone: DeliveryDraft = { name: 'Kwame', phone: '123', address: 'Osu, Accra' };
    expect(validateOrderWhere('delivery', null, badPhone)).toEqual({
      ok: false,
      reason: 'delivery',
    });

    const valid: DeliveryDraft = {
      name: '  Kwame Mensah ',
      phone: '024 555 0192',
      address: ' Oxford St, Osu ',
    };
    expect(validateOrderWhere('delivery', null, valid)).toEqual({
      ok: true,
      tableCode: null,
      fulfilment: {
        type: 'delivery',
        contact: { name: 'Kwame Mensah', phone: '+233245550192' },
        address: 'Oxford St, Osu',
      },
    });
  });
});

describe('orderWhereSummary', () => {
  const labels = {
    takeaway: 'Takeaway',
    pickup: 'Online pickup',
    delivery: 'Delivery',
    table: (code: string) => `Table ${code}`,
  };

  test('formats a compact summary for every order destination', () => {
    expect(orderWhereSummary(null, null, EMPTY_DELIVERY, labels)).toBe('');
    expect(orderWhereSummary('takeaway', null, EMPTY_DELIVERY, labels)).toBe('Takeaway');
    expect(orderWhereSummary('table', '3', EMPTY_DELIVERY, labels)).toBe('Table 3');
    expect(
      orderWhereSummary('pickup', null, { name: 'Ama', phone: '024 555 0192', address: '' }, labels),
    ).toBe('Online pickup · Ama');
    expect(
      orderWhereSummary(
        'delivery',
        null,
        { name: 'Kwame', phone: '024 555 0192', address: 'Oxford St' },
        labels,
      ),
    ).toBe('Delivery · Kwame');
  });
});
