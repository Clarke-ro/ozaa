import {
  deliverySummary,
  EMPTY_DELIVERY,
  validateOrderWhere,
  type DeliveryDraft,
} from './orderWhere';

describe('validateOrderWhere', () => {
  test('requires staff to explicitly choose Takeaway, Table, or Delivery', () => {
    expect(validateOrderWhere(null, null, EMPTY_DELIVERY)).toEqual({
      ok: false,
      reason: 'pick_type',
    });
  });

  test('accepts Takeaway with null tableCode and no fulfilment', () => {
    expect(validateOrderWhere('takeaway', null, EMPTY_DELIVERY)).toEqual({
      ok: true,
      tableCode: null,
      fulfilment: undefined,
    });
  });

  test('requires a selected tableCode when Table is chosen', () => {
    expect(validateOrderWhere('table', null, EMPTY_DELIVERY)).toEqual({
      ok: false,
      reason: 'pick_table',
    });
    expect(validateOrderWhere('table', '3', EMPTY_DELIVERY)).toEqual({
      ok: true,
      tableCode: '3',
      fulfilment: undefined,
    });
  });

  test('validates Ghana phone, name, and address when Delivery is chosen', () => {
    const partial: DeliveryDraft = { name: 'Kwame', phone: '024 555 0192', address: '' };
    expect(validateOrderWhere('delivery', null, partial)).toEqual({
      ok: false,
      reason: 'delivery_details',
    });

    const badPhone: DeliveryDraft = { name: 'Kwame', phone: '123', address: 'Osu, Accra' };
    expect(validateOrderWhere('delivery', null, badPhone)).toEqual({
      ok: false,
      reason: 'delivery_details',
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

describe('deliverySummary', () => {
  test('returns null when empty and joins name + address concisely when filled', () => {
    expect(deliverySummary(EMPTY_DELIVERY)).toBeNull();
    expect(deliverySummary({ name: 'Kwame', phone: '024 555 0192', address: '' })).toBe('Kwame');
    expect(deliverySummary({ name: 'Kwame', phone: '024 555 0192', address: 'Osu, Accra' })).toBe(
      'Kwame · Osu, Accra',
    );
  });
});
